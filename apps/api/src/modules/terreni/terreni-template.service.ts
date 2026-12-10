import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MountType, Prisma, TerreniProposalStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import type { EngineTemplate, ProgressRule } from './shared/terreni-progress';
import {
  HOUSE_NOTICE,
  isRoofTemplate,
  progressStepCodeFor,
  type KulmGate,
  type KulmQuantityKey,
} from './shared/terreni-kulm';
import { ROOF_NOTICE } from './shared/terreni-blueprint';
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
import { audit, phaseExtras, stepExtras } from './terreni-state';
import type { TerreniContext } from './terreni.guard';

export const TEMPLATE_CODE = 'toke-v1';
export const TEMPLATE_MISSING =
  'Blueprint-i "Projekte në tokë" nuk është ngarkuar ende (npm run seed:terreni).';
const CHECK_NOT_FOUND = 'Kontrolli nuk u gjet';

/**
 * The feature flag TERRENI_KULM_V1: roof projects ("Projekte në kulm") get
 * their phases from the template kulm-v1. Off (the default): roof rows show
 * "Fazat për kulme: në përgatitje", exactly as before the roof template.
 * Read on every call, so tests and a restart-free switch both work.
 */
export const kulmEnabled = () =>
  ['1', 'true', 'on', 'yes'].includes(
    (process.env.TERRENI_KULM_V1 ?? '').trim().toLowerCase(),
  );

/** What a project without a template shows instead of phases. */
export const noticeFor = (mountType: MountType) =>
  mountType === MountType.SHTEPI && kulmEnabled() ? HOUSE_NOTICE : ROOF_NOTICE;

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
  private readonly engineCache = new Map<
    string,
    { at: number; value: EngineTemplate }
  >();
  private typesCache: {
    at: number;
    value: { code: string; types: MountType[] }[];
  } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * The template a mount type gets, or null (no template: the notice).
   * The types come from the template rows (projectType + projectTypes),
   * not from constants; a roof template counts only with the flag on.
   */
  async codeFor(mountType: MountType): Promise<string | null> {
    let cached = this.typesCache;
    if (!cached || Date.now() - cached.at >= ENGINE_CACHE_MS) {
      const rows = await this.prisma.terreniTemplate.findMany({
        where: { isActive: true },
        orderBy: { id: 'asc' },
        select: { code: true, projectType: true, projectTypes: true },
      });
      cached = {
        at: Date.now(),
        value: rows.map((r) => ({
          code: r.code,
          types: r.projectTypes.length ? r.projectTypes : [r.projectType],
        })),
      };
      this.typesCache = cached;
    }
    const found = cached.value.find(
      (t) =>
        t.types.includes(mountType) &&
        (!isRoofTemplate(t.code) || kulmEnabled()),
    );
    return found?.code ?? null;
  }

  /** Whether a blueprint of this template is shown for this mount type. */
  async serves(templateCode: string, mountType: MountType) {
    return (await this.codeFor(mountType)) === templateCode;
  }

  /** The active template with phases, steps and checks, or 404. */
  async load(code = TEMPLATE_CODE) {
    const template = await this.prisma.terreniTemplate.findUnique({
      where: { code },
      include: {
        phases: {
          // A project's own phases (Fazat) are not part of the template.
          where: { projectId: null },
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
  async view(code = TEMPLATE_CODE): Promise<TemplateView> {
    const t = await this.load(code);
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
      projectTypes: t.projectTypes.length ? t.projectTypes : [t.projectType],
      quantityLabels: (t.quantityLabels ?? null) as KulmQuantityKey[] | null,
      gate: (t.gate ?? null) as KulmGate | null,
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
        ...phaseExtras(p),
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
          ...stepExtras(s),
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
  async engineTemplate(code = TEMPLATE_CODE): Promise<EngineTemplate> {
    const cached = this.engineCache.get(code);
    if (cached && Date.now() - cached.at < ENGINE_CACHE_MS) return cached.value;
    const t = await this.load(code);
    const options = t.options as unknown as BlueprintOption[];
    const gate = (t.gate ?? null) as KulmGate | null;
    const value: EngineTemplate = {
      code: t.code,
      quantityKeys: t.quantityKeys,
      optionKeys: options.map((o) => o.key),
      // No gate on the row: the ground gate (P6 + P7) and its message.
      ...(gate && {
        gatePhases: gate.opensWhen,
        gateClosedMessage: gate.textClosed,
      }),
      phases: t.phases.map((p) => {
        const steps = p.steps.map((s) => ({
          code: s.code,
          sort: s.sort,
          kind: s.kind === 'UNIT' ? ('unit' as const) : ('check' as const),
          unitCode: s.unitCode,
          unitQuantityKey: s.unitQuantityKey,
          optionKey: s.optionKey,
          nr: s.nr,
          isEngineerCheck: s.isEngineerCheck,
        }));
        return {
          code: p.code,
          section: p.section === 'PARA' ? 'para' : 'terren',
          sort: p.sort,
          nr: p.nr,
          shortTitle: p.shortTitle,
          unitCode: p.unitCode,
          unitLabel: p.unitLabel,
          unitQuantityKey: p.unitQuantityKey,
          // A phase with its own rule (roof) does not use the ground's
          // "sequential" arithmetic; its order rules are the roof's.
          isSequential: p.progressRule ? false : p.isSequential,
          isGate: p.isGate,
          optionKey: p.optionKey,
          ...(p.progressRule && {
            progressRule: p.progressRule as ProgressRule,
            progressStepCode: progressStepCodeFor({
              progressRule: p.progressRule,
              unitQuantityKey: p.unitQuantityKey,
              steps,
            }),
          }),
          steps,
          checks: p.checks.map((c) => ({
            id: c.id,
            sort: c.sort,
            status: proposal(c.status),
          })),
        };
      }),
    };
    this.engineCache.set(code, { at: Date.now(), value });
    return value;
  }

  /** Forget the cached engine templates (after a decision, in tests). */
  invalidate() {
    this.engineCache.clear();
    this.typesCache = null;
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
