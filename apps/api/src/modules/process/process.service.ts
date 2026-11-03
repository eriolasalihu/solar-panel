import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DealOutcome, DealPhase, PhaseChange } from '@prisma/client';
import { format } from 'date-fns';
import { sq } from 'date-fns/locale';
import { PHASES, phaseName } from '../../common/phases';
import { fillTemplate, TEMPLATE_FIELDS } from '../../common/template';
import { PrismaService } from '../../database/prisma.service';
import {
  CreatePhaseDutyDto,
  CreateTemplateDto,
  RenderTemplateDto,
  UpdatePhaseDutyDto,
  UpdatePhaseInfoDto,
  UpdateTemplateDto,
} from './dto/process.dto';
import { trimToNull } from '../../common/normalize';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Phase durations are averaged over this many most recent finished stints. */
const DURATION_SAMPLE = 6;

@Injectable()
export class ProcessService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  /**
   * The whole Process map in one call: per phase its description, checklist,
   * who does what, open deals, templates, how long it usually takes, and
   * warnings (one person holding several roles, nobody assigned).
   */
  async phases() {
    const [infos, duties, deals, templates, changes] = await Promise.all([
      this.prisma.phaseInfo.findMany(),
      this.prisma.phaseDuty.findMany({
        orderBy: [{ isLead: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }],
        include: {
          role: {
            include: { employee: { select: { id: true, fullName: true } } },
          },
          externalParty: {
            select: { id: true, name: true, description: true },
          },
        },
      }),
      this.prisma.project.findMany({
        where: { outcome: DealOutcome.OPEN },
        select: {
          id: true,
          title: true,
          phase: true,
          valueEur: true,
          capacityKw: true,
          partner: { select: { name: true } },
          manager: { select: { id: true, fullName: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.documentTemplate.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.phaseChange.findMany({
        orderBy: [{ projectId: 'asc' }, { changedAt: 'asc' }],
      }),
    ]);

    const durations = phaseDurations(changes);

    return PHASES.map((meta) => {
      const info = infos.find((i) => i.phase === meta.phase);
      const phaseDuties = duties
        .filter((d) => d.phase === meta.phase)
        .map((d) => ({
          id: d.id,
          duty: d.duty,
          isLead: d.isLead,
          sortOrder: d.sortOrder,
          kind: d.role ? ('INTERNAL' as const) : ('EXTERNAL' as const),
          role: d.role && { id: d.role.id, name: d.role.name },
          holder: d.role?.employee ?? null,
          externalParty: d.externalParty,
        }));

      // Warnings worth a yellow box on the page.
      const warnings: string[] = [];
      const internal = phaseDuties.filter((d) => d.kind === 'INTERNAL');
      const byHolder = new Map<number, { name: string; roles: Set<string> }>();
      for (const d of internal) {
        if (!d.holder) continue;
        const entry = byHolder.get(d.holder.id) ?? {
          name: d.holder.fullName,
          roles: new Set(),
        };
        entry.roles.add(d.role!.name);
        byHolder.set(d.holder.id, entry);
      }
      for (const { name, roles } of byHolder.values()) {
        if (roles.size > 1) {
          warnings.push(
            `Një person i mban ${roles.size === 2 ? 'të dy rolet' : 'të gjitha rolet'} këtu. Nëse ${name.split(' ')[0]} mungon, kjo fazë ndalet.`,
          );
        }
      }
      const vacant = internal.filter((d) => !d.holder).map((d) => d.role!.name);
      if (vacant.length) {
        warnings.push(
          `Askush nuk mban ${vacant.length === 1 ? 'rolin' : 'rolet'} ${vacant.join(', ')}; kjo punë nuk ka përgjegjës.`,
        );
      }
      if (internal.length === 0) {
        warnings.push(
          'Askush brenda kompanisë nuk është caktuar për këtë fazë.',
        );
      }

      return {
        ...meta,
        description: info?.description ?? '',
        checklist: info?.checklist ?? [],
        duties: phaseDuties,
        warnings,
        deals: deals
          .filter((d) => d.phase === meta.phase)
          .map((d) => ({
            ...d,
            valueEur: d.valueEur?.toNumber() ?? null,
            capacityKw: d.capacityKw?.toNumber() ?? null,
          })),
        templates: templates
          .filter((t) => t.phase === meta.phase)
          .map(({ id, name }) => ({ id, name })),
        duration: durations.get(meta.phase) ?? null,
      };
    });
  }

  async updatePhaseInfo(phase: DealPhase, dto: UpdatePhaseInfoDto) {
    const checklist = dto.checklist?.map((item) => item.trim()).filter(Boolean);
    return this.prisma.phaseInfo.upsert({
      where: { phase },
      create: {
        phase,
        description: dto.description?.trim() ?? '',
        checklist: checklist ?? [],
      },
      update: {
        ...(dto.description !== undefined && {
          description: dto.description.trim(),
        }),
        ...(checklist && { checklist }),
      },
    });
  }

  // ---------- Who does what ----------

  async createDuty(dto: CreatePhaseDutyDto) {
    await this.assertOneOwner(dto.roleId, dto.externalPartyId);
    return this.prisma.phaseDuty.create({
      data: {
        phase: dto.phase,
        duty: dto.duty.trim(),
        isLead: dto.isLead ?? false,
        sortOrder: dto.sortOrder ?? 0,
        roleId: dto.roleId ?? null,
        externalPartyId: dto.externalPartyId ?? null,
      },
    });
  }

  async updateDuty(id: number, dto: UpdatePhaseDutyDto) {
    const existing = await this.prisma.phaseDuty.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Detyrimi ${id} nuk u gjet`);
    const roleId = dto.roleId === undefined ? existing.roleId : dto.roleId;
    const partyId =
      dto.externalPartyId === undefined
        ? existing.externalPartyId
        : dto.externalPartyId;
    await this.assertOneOwner(roleId, partyId);
    return this.prisma.phaseDuty.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.duty !== undefined && { duty: dto.duty.trim() }),
      },
    });
  }

  async removeDuty(id: number) {
    const existing = await this.prisma.phaseDuty.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Detyrimi ${id} nuk u gjet`);
    return this.prisma.phaseDuty.delete({ where: { id } });
  }

  // ---------- Templates ----------

  findTemplates() {
    return this.prisma.documentTemplate.findMany({
      orderBy: [{ phase: 'asc' }, { name: 'asc' }],
    });
  }

  async findTemplate(id: number) {
    const template = await this.prisma.documentTemplate.findUnique({
      where: { id },
    });
    if (!template) throw new NotFoundException(`Shablloni ${id} nuk u gjet`);
    return template;
  }

  createTemplate(dto: CreateTemplateDto) {
    return this.prisma.documentTemplate.create({
      data: {
        name: dto.name.trim(),
        phase: dto.phase ?? null,
        subject: trimToNull(dto.subject) ?? null,
        body: dto.body,
      },
    });
  }

  async updateTemplate(id: number, dto: UpdateTemplateDto) {
    await this.findTemplate(id);
    return this.prisma.documentTemplate.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(dto.phase !== undefined && { phase: dto.phase }),
        subject: trimToNull(dto.subject),
        ...(dto.body !== undefined && { body: dto.body }),
      },
    });
  }

  async removeTemplate(id: number) {
    await this.findTemplate(id);
    return this.prisma.documentTemplate.delete({ where: { id } });
  }

  /** The template with {{placeholders}} filled from a deal (if given). */
  async renderTemplate(id: number, dto: RenderTemplateDto, userId: number) {
    const template = await this.findTemplate(id);
    const values = await this.templateValues(userId, dto.projectId);
    return {
      subject: template.subject ? fillTemplate(template.subject, values) : null,
      body: fillTemplate(template.body, values),
      fields: TEMPLATE_FIELDS,
    };
  }

  /** Values for {{placeholders}}; shared with the follow-up drafts. */
  async templateValues(userId: number, projectId?: number | null) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const values: Record<string, string | number | null> = {
      companyName: this.config.get<string>('COMPANY_NAME') ?? 'ACSOLAR',
      today: format(new Date(), 'd MMMM yyyy', { locale: sq }).toLowerCase(),
      senderName: user?.fullName ?? null,
    };
    if (projectId) {
      const project = await this.prisma.project.findUnique({
        where: { id: projectId },
        include: { partner: true, manager: true },
      });
      if (!project)
        throw new BadRequestException(`Projekti ${projectId} nuk ekziston`);
      Object.assign(values, {
        dealTitle: project.title,
        partnerName: project.partner.name,
        location: project.location,
        capacityKw: project.capacityKw
          ? `${project.capacityKw.toNumber()} kW`
          : null,
        valueEur: project.valueEur
          ? `€${project.valueEur.toNumber().toLocaleString('en')}`
          : null,
        phase: phaseName(project.phase),
        ownerName: project.manager?.fullName ?? null,
      });
    }
    return values;
  }

  private async assertOneOwner(
    roleId?: number | null,
    partyId?: number | null,
  ) {
    if ((roleId == null) === (partyId == null)) {
      throw new BadRequestException(
        'Një detyrim i përket saktësisht një roli ose një pale të jashtme',
      );
    }
    if (roleId != null) {
      const role = await this.prisma.companyRole.findUnique({
        where: { id: roleId },
      });
      if (!role) throw new BadRequestException(`Roli ${roleId} nuk ekziston`);
    }
    if (partyId != null) {
      const party = await this.prisma.externalParty.findUnique({
        where: { id: partyId },
      });
      if (!party)
        throw new BadRequestException(`Pala e jashtme ${partyId} nuk ekziston`);
    }
  }
}

/**
 * How long deals stayed in each phase, from the phase history. A "stint"
 * runs from entering a phase to the next move; only finished stints count.
 * Uses the most recent DURATION_SAMPLE stints per phase.
 */
function phaseDurations(changes: PhaseChange[]) {
  const stints = new Map<DealPhase, { days: number; endedAt: Date }[]>();
  for (let i = 0; i < changes.length - 1; i++) {
    const current = changes[i];
    const next = changes[i + 1];
    if (next.projectId !== current.projectId) continue;
    const days =
      (next.changedAt.getTime() - current.changedAt.getTime()) / DAY_MS;
    const list = stints.get(current.toPhase) ?? [];
    list.push({ days, endedAt: next.changedAt });
    stints.set(current.toPhase, list);
  }

  const result = new Map<
    DealPhase,
    {
      averageDays: number;
      fastestDays: number;
      slowestDays: number;
      sampleSize: number;
    }
  >();
  for (const [phase, list] of stints) {
    const recent = list
      .sort((a, b) => b.endedAt.getTime() - a.endedAt.getTime())
      .slice(0, DURATION_SAMPLE)
      .map((s) => s.days);
    const round = (n: number) => Math.round(n * 10) / 10;
    result.set(phase, {
      averageDays: round(recent.reduce((a, b) => a + b, 0) / recent.length),
      fastestDays: round(Math.min(...recent)),
      slowestDays: round(Math.max(...recent)),
      sampleSize: recent.length,
    });
  }
  // Phases nobody has left yet simply have no entry.
  return result;
}
