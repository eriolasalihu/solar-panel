import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MountType, Prisma, TerreniProposalStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import type { EngineTemplate } from './shared/terreni-progress';
import {
  formatDay,
  type BlueprintOption,
  type BlueprintSection,
} from './shared/terreni-blueprint';
import type {
  DecideCheckInput,
  TemplateCheckView,
  TemplateView,
} from './shared/terreni-types';
import { audit } from './terreni-state';
import type { TerreniContext } from './terreni.guard';

export const TEMPLATE_CODE = 'toke-v1';
export const TEMPLATE_MISSING =
  'Blueprint-i "Projekte në tokë" nuk është ngarkuar ende (npm run seed:terreni).';
const CHECK_NOT_FOUND = 'Kontrolli nuk u gjet';

/** The engine template is re-read after this long (or after a decision). */
const ENGINE_CACHE_MS = 30_000;

const proposal = (status: TerreniProposalStatus) =>
  status === 'MIRATUAR'
    ? 'miratuar'
    : status === 'FSHIRE'
      ? 'fshire'
      : 'propozim';

const decidedWord = (status: TerreniProposalStatus) =>
  status === 'MIRATUAR' ? 'miratuar' : 'fshirë';

const checkInclude = {
  decidedBy: { select: { id: true, fullName: true } },
} satisfies Prisma.TerreniTemplateCheckInclude;

// The blueprint template: read for the "Fazat e punës" tab and the engine,
// decided check by check by the engineer ("Propozim" -> Mirato / Fshi).
@Injectable()
export class TerreniTemplateService {
  private engineCache: { at: number; value: EngineTemplate } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  /** The active template with phases, steps and checks, or 404. */
  async load(code = TEMPLATE_CODE) {
    const template = await this.prisma.terreniTemplate.findUnique({
      where: { code },
      include: {
        phases: {
          orderBy: { sort: 'asc' },
          include: {
            steps: { orderBy: { sort: 'asc' } },
            checks: { orderBy: { sort: 'asc' }, include: checkInclude },
          },
        },
      },
    });
    if (!template || !template.isActive) {
      throw new NotFoundException(TEMPLATE_MISSING);
    }
    return template;
  }

  /** GET /terreni/template */
  async view(): Promise<TemplateView> {
    const t = await this.load();
    const options = t.options as unknown as BlueprintOption[];
    const sections = t.sections as unknown as BlueprintSection[];
    return {
      code: t.code,
      projectType: t.projectType as MountType,
      name: t.name,
      source: t.source,
      createdFrom: t.createdFrom,
      version: t.version,
      quantityKeys: t.quantityKeys,
      options: options.map((o) => ({
        ...o,
        affects: t.phases.flatMap((p) => [
          ...(p.optionKey === o.key ? [`${p.nr} ${p.shortTitle}`] : []),
          ...p.steps.filter((s) => s.optionKey === o.key).map((s) => s.nr),
        ]),
      })),
      sections,
      phases: t.phases.map((p) => ({
        id: p.id,
        code: p.code,
        section: p.section === 'PARA' ? 'para' : 'terren',
        nr: p.nr,
        ref: p.ref,
        sort: p.sort,
        title: p.title,
        shortTitle: p.shortTitle,
        subtitle: p.subtitle,
        documentNote: p.documentNote,
        optionKey: p.optionKey,
        responsibleDefault: p.responsibleDefault,
        responsibleIsProposal: p.responsibleIsProposal,
        unit:
          p.unitCode && p.unitQuantityKey
            ? {
                code: p.unitCode,
                label: p.unitLabel,
                quantityKey: p.unitQuantityKey,
              }
            : null,
        isSequential: p.isSequential,
        isGate: p.isGate,
        risks: p.risks as string[],
        results: p.results as { name: string; isProposal: boolean }[],
        dependsOn: p.dependsOn,
        enables: p.enables,
        documentRemark: p.documentRemark,
        steps: p.steps.map((s) => ({
          id: s.id,
          code: s.code,
          nr: s.nr,
          ref: s.ref,
          sort: s.sort,
          title: s.title,
          shortTitle: s.shortTitle,
          description: s.description,
          descriptionIsProposal: s.descriptionIsProposal,
          kind: s.kind === 'UNIT' ? 'unit' : 'check',
          unit:
            s.unitCode && s.unitQuantityKey
              ? { code: s.unitCode, quantityKey: s.unitQuantityKey }
              : null,
          isEngineerCheck: s.isEngineerCheck,
          isEditableSlot: s.isEditableSlot,
          documentNote: s.documentNote,
          optionKey: s.optionKey,
        })),
        checks: p.checks.map((c) => this.checkView(c)),
      })),
    };
  }

  private checkView(
    c: Prisma.TerreniTemplateCheckGetPayload<{ include: typeof checkInclude }>,
  ): TemplateCheckView {
    return {
      id: c.id,
      sort: c.sort,
      text: c.text,
      isProposal: c.isProposal,
      status: proposal(c.status),
      decidedBy: c.decidedBy,
      decidedAt: c.decidedAt?.toISOString() ?? null,
    };
  }

  /** The template as the engine reads it (database ids as check ids). */
  async engineTemplate(): Promise<EngineTemplate> {
    const cached = this.engineCache;
    if (cached && Date.now() - cached.at < ENGINE_CACHE_MS) return cached.value;
    const t = await this.load();
    const options = t.options as unknown as BlueprintOption[];
    const value: EngineTemplate = {
      quantityKeys: t.quantityKeys,
      optionKeys: options.map((o) => o.key),
      phases: t.phases.map((p) => ({
        code: p.code,
        section: p.section === 'PARA' ? 'para' : 'terren',
        sort: p.sort,
        nr: p.nr,
        shortTitle: p.shortTitle,
        unitCode: p.unitCode,
        unitLabel: p.unitLabel,
        unitQuantityKey: p.unitQuantityKey,
        isSequential: p.isSequential,
        isGate: p.isGate,
        optionKey: p.optionKey,
        steps: p.steps.map((s) => ({
          code: s.code,
          sort: s.sort,
          kind: s.kind === 'UNIT' ? 'unit' : 'check',
          unitCode: s.unitCode,
          unitQuantityKey: s.unitQuantityKey,
          optionKey: s.optionKey,
        })),
        checks: p.checks.map((c) => ({
          id: c.id,
          sort: c.sort,
          status: proposal(c.status),
        })),
      })),
    };
    this.engineCache = { at: Date.now(), value };
    return value;
  }

  /** Forget the cached engine template (after a decision, in tests). */
  invalidate() {
    this.engineCache = null;
  }

  /**
   * POST /terreni/template/checks/:checkId/decide — approves a Propozim
   * (it becomes a gate for every project on the template) or deletes it
   * (status FSHIRE: hidden, never removed). Audited (template_check.decided).
   */
  async decideCheck(
    checkId: number,
    dto: DecideCheckInput,
    actor: TerreniContext,
  ): Promise<TemplateCheckView> {
    const row = await this.prisma.$transaction(async (tx) => {
      const check = await tx.terreniTemplateCheck.findUnique({
        where: { id: checkId },
        include: { ...checkInclude, templatePhase: { select: { id: true } } },
      });
      if (!check) throw new NotFoundException(CHECK_NOT_FOUND);
      if (check.status === dto.status) {
        throw new ConflictException(
          `Kontrolli është vendosur tashmë (${decidedWord(check.status)} më ${formatDay(check.decidedAt?.toISOString().slice(0, 10), true)})`,
        );
      }
      const updated = await tx.terreniTemplateCheck.update({
        where: { id: checkId },
        data: {
          status: dto.status,
          decidedById: actor.user.id,
          decidedAt: new Date(),
        },
        include: checkInclude,
      });
      // A check that is back from FSHIRE needs its project rows (projects
      // instantiated while it was deleted have none).
      if (dto.status === 'MIRATUAR') {
        const phases = await tx.terreniPhase.findMany({
          where: { templatePhaseId: check.templatePhase.id },
          select: { id: true },
        });
        if (phases.length) {
          await tx.terreniPhaseCheck.createMany({
            data: phases.map((p) => ({
              projectPhaseId: p.id,
              templateCheckId: checkId,
            })),
            skipDuplicates: true,
          });
        }
      }
      await audit(tx, {
        projectId: null,
        tableName: 'TerreniTemplateCheck',
        rowId: checkId,
        action: 'template_check.decided',
        actorId: actor.user.id,
        before: { status: check.status, text: check.text },
        after: { status: dto.status },
      });
      return updated;
    });
    this.invalidate();
    return this.checkView(row);
  }
}
