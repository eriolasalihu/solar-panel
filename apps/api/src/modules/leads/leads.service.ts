import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LeadSource, LeadStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ProjectsService, siteTypeFor } from '../projects/projects.service';
import { ConvertLeadDto } from './dto/convert-lead.dto';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { trimToNull } from '../../common/normalize';

// Sent with every lead so a converted one can link to its partner.
const include = {
  partner: { select: { id: true, name: true } },
} satisfies Prisma.LeadInclude;

type LeadWithPartner = Prisma.LeadGetPayload<{ include: typeof include }>;

interface LeadFilters {
  status?: LeadStatus;
  source?: LeadSource;
}

@Injectable()
export class LeadsService {
  constructor(
    private prisma: PrismaService,
    private projects: ProjectsService,
  ) {}

  async create(dto: CreateLeadDto) {
    const lead = await this.prisma.lead.create({
      data: { ...this.toData(dto), fullName: dto.fullName.trim() },
      include,
    });
    return toResponse(lead);
  }

  async findAll(filters: LeadFilters = {}) {
    const leads = await this.prisma.lead.findMany({
      where: filters,
      orderBy: { createdAt: 'desc' }, // newest first: those need a reply
      include,
    });
    return leads.map(toResponse);
  }

  async findOne(id: number) {
    return toResponse(await this.findLead(id));
  }

  async update(id: number, dto: UpdateLeadDto) {
    const existing = await this.findLead(id);
    if (existing.status === LeadStatus.CONVERTED && dto.status !== undefined) {
      throw new BadRequestException(
        'Ky klient është konvertuar tashmë; statusi i tij nuk mund të ndryshojë më',
      );
    }
    const lead = await this.prisma.lead.update({
      where: { id },
      data: {
        ...this.toData(dto),
        ...(dto.fullName !== undefined && { fullName: dto.fullName.trim() }),
      },
      include,
    });
    return toResponse(lead);
  }

  async remove(id: number) {
    await this.findLead(id);
    // The partner it was converted into (if any) stays.
    return toResponse(
      await this.prisma.lead.delete({ where: { id }, include }),
    );
  }

  /**
   * Turns a lead into a Partner in one step:
   * - Partner: named after the company (or the person for homeowners)
   * - Contact: the person, as the partner's primary contact (companies only)
   * - Project: optional, in stage REQUEST (phase 5, Lead) with the estimated kW
   * All or nothing: if any step fails, nothing is saved.
   */
  async convert(id: number, dto: ConvertLeadDto, userId: number) {
    const lead = await this.findLead(id);
    if (lead.status === LeadStatus.CONVERTED) {
      throw new ConflictException(
        `Ky klient është konvertuar tashmë${lead.partner ? ` në "${lead.partner.name}"` : ''}`,
      );
    }

    const company = lead.company?.trim();
    const createProject = dto.createProject ?? true;

    return this.prisma.$transaction(async (tx) => {
      // Claim the lead first. This UPDATE locks the row, so a second convert
      // running at the same time (double click, retry) waits here, then sees
      // CONVERTED and stops before creating a duplicate partner.
      const claimed = await tx.lead.updateMany({
        where: { id, status: { not: LeadStatus.CONVERTED } },
        data: { status: LeadStatus.CONVERTED, convertedAt: new Date() },
      });
      if (claimed.count === 0) {
        throw new ConflictException('Ky klient është konvertuar tashmë');
      }

      const partner = await tx.partner.create({
        data: {
          name: company || lead.fullName,
          type: lead.partnerType,
          contactName: company ? lead.fullName : null,
          email: lead.email,
          phone: lead.phone,
          city: lead.city,
          notes: lead.notes,
        },
      });

      if (company) {
        const [firstName, ...rest] = lead.fullName.trim().split(/\s+/);
        await tx.contact.create({
          data: {
            firstName,
            lastName: rest.join(' ') || '-',
            email: lead.email,
            phone: lead.phone,
            isPrimary: true,
            partnerId: partner.id,
          },
        });
      }

      // Same path as POST /projects: code, stage REQUEST, checklists, history.
      const project = createProject
        ? await this.projects.createInTx(
            tx,
            {
              title:
                dto.projectTitle?.trim() ||
                (lead.estimatedKw
                  ? `${lead.estimatedKw.toNumber()} kW – ${partner.name}`
                  : `Sistem solar – ${partner.name}`),
              partnerId: partner.id,
              siteType: siteTypeFor(lead.partnerType),
              capacityKw: lead.estimatedKw,
              location: lead.city,
              contactName: lead.fullName,
              contactPhone: lead.phone,
            },
            userId,
          )
        : null;

      const converted = await tx.lead.update({
        where: { id },
        data: { partnerId: partner.id },
        include,
      });

      return {
        lead: toResponse(converted),
        partner,
        project: project && {
          ...project,
          batteryKwh: project.batteryKwh?.toNumber() ?? null,
          capacityKw: project.capacityKw?.toNumber() ?? null,
          valueEur: project.valueEur?.toNumber() ?? null,
        },
      };
    });
  }

  private async findLead(id: number): Promise<LeadWithPartner> {
    const lead = await this.prisma.lead.findUnique({ where: { id }, include });
    if (!lead) {
      throw new NotFoundException(`Klienti ${id} nuk u gjet`);
    }
    return lead;
  }

  // undefined = "not sent, leave as is", null/"" = "clear it".
  private toData(dto: UpdateLeadDto) {
    return {
      company: trimToNull(dto.company),
      email: trimToNull(dto.email),
      phone: trimToNull(dto.phone),
      city: trimToNull(dto.city),
      notes: trimToNull(dto.notes),
      partnerType: dto.partnerType,
      source: dto.source,
      status: dto.status,
      estimatedKw: dto.estimatedKw,
    };
  }
}

// Decimal -> plain number for JSON (see ProjectsService).
const toResponse = (lead: LeadWithPartner) => ({
  ...lead,
  estimatedKw: lead.estimatedKw === null ? null : lead.estimatedKw.toNumber(),
});
