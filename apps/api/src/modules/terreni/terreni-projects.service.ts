import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ChecklistState,
  DealOutcome,
  MountType,
  Prisma,
  TerreniMemberRole,
  TerreniPhaseStatus,
  TerreniProblemStatus,
  TerreniReportStatus,
  UserKind,
} from '@prisma/client';
import { HANDOVER_STEP } from '../../common/phases';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { syncOutcomeFromHandover } from '../projects/project-outcome';
import { logActivity, ProjectsService } from '../projects/projects.service';
import {
  DEFAULT_WORKDAYS,
  MOUNT_TYPE_LABELS,
  type BlueprintOption,
} from './shared/terreni-blueprint';
import {
  fieldLabelAt,
  isRoofTemplate,
  roofFromConfig,
  roofQuantities,
  spreadStrings,
  type KulmParallelTrack,
  type RoofConfig,
} from './shared/terreni-kulm';
import {
  hartaTotals,
  MESSAGES,
  minPhotosFor,
  phaseDoneQty,
  phaseProgress,
  segmentsFromLength,
  syncSegments,
  syncTables,
  tablesFromBlocks,
  type EnginePhase,
  type ProjectState,
  type SegmentState,
  type TableState,
} from './shared/terreni-progress';
import type {
  AuditPage,
  FormUnitSet,
  CheckInput,
  CheckView,
  HartaView,
  InstantiateInput,
  MembersInput,
  MemberView,
  MountTypeInput,
  OpenProblemInput,
  PermitStepInput,
  PhasePatchInput,
  PhaseStatusInput,
  PhaseView,
  PlanInput,
  ProblemView,
  ProjectDetail,
  ProjectList,
  ProjectRow as ProjectRowView,
  ReporterContext,
  ReporterPhaseCard,
  ResolveProblemInput,
  SetBlocksInput,
  SetOptionInput,
  SetQuantitiesInput,
  StepDoneInput,
  StepTitleInput,
  StepView,
  TerreniMe,
} from './shared/terreni-types';
import { REVIEWER_WHERE } from './terreni-access';
import { raportiV2Enabled } from './terreni-raporti-flag';
import { TerreniEventsService } from './terreni-events.service';
import {
  stageLinksFor,
  stageForDonePhases,
  stageIndex,
  stageMoveReason,
} from './terreni-stage-links';
import {
  audit,
  blocksOf,
  blueprintSelect,
  checkView,
  decimal,
  isoDay,
  memberInclude,
  memberView,
  num,
  optionsOf,
  PERMIT_STATUS_DB,
  phaseInclude,
  PhaseRow,
  phaseRef,
  phaseSnapshot,
  problemInclude,
  problemView,
  projectHeader,
  projectSelect,
  projectStateOf,
  quantitiesOf,
  roofView,
  sortedPhases,
  sortedSteps,
  stepView,
  toDbDay,
} from './terreni-state';
import {
  BLUEPRINT_NOT_STARTED,
  Db,
  Loaded,
  PHASE_NOT_FOUND,
  PROJECT_NOT_FOUND,
  reportInclude,
  TerreniStateService,
  todayIso,
} from './terreni-state.service';
import {
  kulmEnabled,
  noticeFor,
  TerreniTemplateService,
} from './terreni-template.service';
import type { TerreniContext } from './terreni.guard';
import { FinanceContractsService } from '../finance/v2/finance-contracts.service';

export { todayIso };

const ROOF_CONFIG_REQUIRED =
  'Shkruani fushat e kulmit: stringjet për çdo fushë, inverterët dhe panelet për string.';
const ROOF_STRUCTURE_LOCKED =
  'Panelet, stringjet dhe fushat e kulmit vendosen kur hapen fazat e punës dhe nuk ndryshohen këtu.';
const PERMIT_STEP_NOT_FOUND = 'Hapi i lejes nuk u gjet';
const OTHER_TEMPLATE_OPEN =
  'Projekti i ka fazat e punës të hapura me një lloj tjetër montimi. Ktheni llojin e montimit si më parë.';
const MOUNT_TYPE_LOCKED_ROOF =
  'Projekti ka punë të raportuar në kulm: lloji i montimit ndryshohet vetëm mes llojeve të kulmit.';
const NO_PERMIT_TRACK = 'Ky projekt nuk e ka pistën "Leja dhe kyçja".';
/** The quantities of a roof project that follow from its fields and strings. */
const ROOF_STRUCTURE_KEYS = ['panele', 'stringje', 'fusha'];

type Tx = Prisma.TransactionClient;

const NOT_TOKE =
  'Fazat e punës në tokë vlejnë vetëm për projekte në tokë. Ndryshoni llojin e montimit.';
const OPTION_INVALID = 'Opsioni nuk është i vlefshëm';
const PLAN_END_BEFORE_START =
  'Mbarimi i planifikuar duhet të jetë pas fillimit.';
const MOUNT_TYPE_LOCKED =
  'Projekti ka punë të raportuar në tokë: lloji i montimit nuk ndryshohet më.';
const ONLY_SLOTS = 'Vetëm nënfazat "Etj." mund të riemërohen.';
const PROBLEM_RESOLVED = 'Problemi është zgjidhur tashmë.';
const ONLY_FIELD_WORKERS_REPORT =
  'Vetëm raportuesit e terrenit (telefon + PIN) mund të jenë raportues.';
const FIELD_WORKERS_ONLY_REPORT =
  'Raportuesit e terrenit (telefon + PIN) mund të jenë vetëm raportues.';
const STEP_NOT_FOUND = 'Nënfaza nuk u gjet';
const CHECK_NOT_FOUND = 'Kontrolli nuk u gjet';
const PROBLEM_NOT_FOUND = 'Problemi nuk u gjet';

/** Heavier writes (instantiate, blocks) get more than Prisma's 5 s. */
const TX = { timeout: 30_000, maxWait: 10_000 };

const asJson = (value: unknown) => value as Prisma.InputJsonValue;

// Projects in Terreni: the list, one project's blueprint view (phases with
// progress from the engine), the Harta, the reporter home, and everything
// an engineer manages (instantiate, options, quantities, blocks, plan,
// phase status, steps, checks, problems, members, mount type) — each in
// one transaction, audited where docs/terreni-toke/api.md says so, with
// the live event emitted after the commit.
@Injectable()
export class TerreniProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly state: TerreniStateService,
    private readonly template: TerreniTemplateService,
    private readonly projectsService: ProjectsService,
    private readonly notifications: NotificationsService,
    private readonly events: TerreniEventsService,
    private readonly financeContracts: FinanceContractsService,
  ) {}

  /** GET /terreni/me */
  async me(actor: TerreniContext): Promise<TerreniMe> {
    const membership =
      actor.access === 'RAPORTUES'
        ? await this.prisma.terreniMember.findFirst({
            where: { userId: actor.user.id, role: 'RAPORTUES' },
            select: { projectId: true },
          })
        : null;
    return {
      user: { id: actor.user.id, fullName: actor.user.fullName },
      access: actor.access,
      capabilities: actor.capabilities,
      projectId: membership?.projectId ?? null,
      today: todayIso(),
      raportiV2: raportiV2Enabled(),
    };
  }

  /** GET /terreni/projects */
  async list(_actor: TerreniContext): Promise<ProjectList> {
    const today = todayIso();
    const projects = await this.prisma.project.findMany({
      select: projectSelect,
      orderBy: { updatedAt: 'desc' },
    });
    // What each mount type gets: its template's code, or null (a notice).
    const codeByType = new Map<MountType, string | null>();
    for (const type of Object.values(MountType)) {
      codeByType.set(type, await this.template.codeFor(type));
    }
    const engines = new Map<string, Loaded['template']>();
    for (const code of new Set(codeByType.values())) {
      if (code) engines.set(code, await this.template.engineTemplate(code));
    }
    const ids = projects.map((p) => p.id);
    const [blueprints, phases, problems, lastReports, todayReports, queue] =
      await Promise.all([
        this.prisma.terreniBlueprint.findMany({
          where: { projectId: { in: ids } },
          select: blueprintSelect,
        }),
        this.prisma.terreniPhase.findMany({
          where: { projectId: { in: ids }, custom: false },
          include: phaseInclude,
        }),
        this.prisma.terreniProblem.groupBy({
          by: ['projectId'],
          where: {
            projectId: { in: ids },
            deletedAt: null,
            status: TerreniProblemStatus.HAPUR,
          },
          _count: { _all: true },
        }),
        this.prisma.terreniReport.findMany({
          where: { projectId: { in: ids }, deletedAt: null },
          orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
          distinct: ['projectId'],
          select: {
            id: true,
            projectId: true,
            reportDate: true,
            submittedAt: true,
            status: true,
          },
        }),
        this.prisma.terreniReport.findMany({
          where: {
            projectId: { in: ids },
            deletedAt: null,
            reportDate: toDbDay(today),
          },
          distinct: ['projectId'],
          select: { projectId: true },
        }),
        this.prisma.terreniReport.count({
          where: { status: TerreniReportStatus.SENT, deletedAt: null },
        }),
      ]);
    const bpById = new Map(blueprints.map((b) => [b.projectId, b]));
    const phasesById = new Map<number, PhaseRow[]>();
    for (const p of phases) {
      const list = phasesById.get(p.projectId) ?? [];
      list.push(p);
      phasesById.set(p.projectId, list);
    }
    const openById = new Map(problems.map((g) => [g.projectId, g._count._all]));
    const lastById = new Map(lastReports.map((r) => [r.projectId, r]));
    const todayIds = new Set(todayReports.map((r) => r.projectId));

    const rows: ProjectRowView[] = projects.map((p) => {
      const code = codeByType.get(p.mountType) ?? null;
      const header = {
        ...projectHeader(p),
        phasesAvailable: code !== null,
        notice: code === null ? noticeFor(p.mountType) : null,
      };
      const bp = bpById.get(p.id);
      // The blueprint counts only while its template serves the mount type
      // (a ground blueprint on a project changed to a roof stays hidden).
      const template =
        bp && bp.template.code === code ? engines.get(code) : undefined;
      const last = lastById.get(p.id);
      const lastReport = last
        ? {
            id: last.id,
            reportDate: isoDay(last.reportDate)!,
            submittedAt: last.submittedAt.toISOString(),
            status: last.status,
          }
        : null;
      if (!bp || !template) {
        return {
          ...header,
          hasBlueprint: !!bp,
          progress: null,
          openProblems: openById.get(p.id) ?? 0,
          lastReport,
          hasReportToday: null,
        };
      }
      const projectPhases = sortedPhases(phasesById.get(p.id) ?? []);
      const state = projectStateOf(bp, projectPhases);
      const progress = this.progressSummary(template, state, today);
      return {
        ...header,
        hasBlueprint: true,
        progress,
        openProblems: openById.get(p.id) ?? 0,
        lastReport,
        hasReportToday: progress.gateOpen ? todayIds.has(p.id) : null,
      };
    });
    // Newest activity first: the last report, else the project's own change.
    const activity = (r: ProjectRowView) =>
      r.lastReport?.submittedAt ??
      projects.find((p) => p.id === r.id)!.updatedAt.toISOString();
    rows.sort((a, b) => activity(b).localeCompare(activity(a)));

    const terrenInProgress = (r: ProjectRowView) =>
      r.progress?.phasesInProgress.some((p) => p.section === 'terren') ?? false;
    return {
      today,
      rows,
      summary: {
        total: rows.length,
        toke: rows.filter((r) => r.mountType === MountType.TOKE).length,
        kulm: rows.filter((r) => r.mountType !== MountType.TOKE).length,
        withProblems: rows.filter((r) => r.openProblems > 0).length,
        withoutReportToday: rows
          .filter(
            (r) =>
              r.isLive &&
              r.progress?.gateOpen &&
              terrenInProgress(r) &&
              r.hasReportToday === false,
          )
          .map((r) => ({ id: r.id, title: r.title })),
        reviewQueue: queue,
      },
      kulmEnabled: kulmEnabled(),
    };
  }

  private progressSummary(
    template: Loaded['template'],
    state: ProjectState,
    today: string,
  ) {
    const progress = this.state.progressFromState(template, state, today);
    const ref = (code: string) => {
      const t = template.phases.find((p) => p.code === code)!;
      return phaseRef({
        code: t.code,
        nr: t.nr,
        shortTitle: t.shortTitle,
        section: t.section === 'para' ? 'PARA' : 'TERREN',
      });
    };
    return {
      pct: progress.pct,
      phasesDone: progress.phasesDone,
      phasesApplicable: progress.phasesApplicable,
      phasesInProgress: progress.phasesInProgress.map(ref),
      nextPhase: progress.nextPhase ? ref(progress.nextPhase) : null,
      gateOpen: progress.gateOpen,
    };
  }

  /** GET /terreni/projects/:projectId — also /terreni/my/project (scoped). */
  detail(projectId: number, _actor: TerreniContext): Promise<ProjectDetail> {
    return this.state.detail(this.prisma, projectId);
  }

  /** GET /terreni/projects/:projectId/harta */
  async harta(projectId: number, _actor: TerreniContext): Promise<HartaView> {
    const loaded = await this.state.load(this.prisma, projectId);
    return this.state.harta(this.prisma, loaded);
  }

  /** GET /terreni/projects/:projectId/form-units (Raporti v2 office form). */
  async formUnits(
    projectId: number,
    actor: TerreniContext,
  ): Promise<Record<string, Record<string, FormUnitSet>>> {
    await this.state.assertOwnProject(projectId, actor);
    const loaded = await this.state.load(this.prisma, projectId);
    return this.state.formUnits(this.prisma, loaded);
  }

  /** The reporter's one project id, or 403 TERRENI_NOT_MEMBER. */
  memberProjectId(actor: TerreniContext): Promise<number> {
    return this.state.memberProjectId(actor);
  }

  /** GET /terreni/my/context */
  async reporterContext(actor: TerreniContext): Promise<ReporterContext> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: actor.user.id },
      select: {
        id: true,
        fullName: true,
        phone: true,
        contractor: { select: { name: true } },
      },
    });
    const me = {
      id: user.id,
      fullName: user.fullName,
      phone: user.phone,
      contractor: user.contractor?.name ?? null,
    };
    const projectId = await this.state.memberProjectId(actor);
    const loaded = await this.state.load(this.prisma, projectId);
    const today = loaded.today;
    const roofCard =
      loaded.blueprint && loaded.roof
        ? roofView(loaded.blueprint, loaded.roof)
        : null;
    const [progress, mine, hasReportToday, tables, segments] =
      await Promise.all([
        this.state.progress(this.prisma, loaded),
        this.prisma.terreniReport.findMany({
          where: { reporterId: actor.user.id, projectId, deletedAt: null },
          orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
          take: 5,
          include: reportInclude,
        }),
        this.prisma.terreniReport.count({
          where: {
            reporterId: actor.user.id,
            projectId,
            deletedAt: null,
            reportDate: toDbDay(today),
          },
        }),
        this.prisma.terreniTable.findMany({
          where: { projectId },
          orderBy: [{ block: 'asc' }, { nr: 'asc' }],
          select: { label: true },
        }),
        this.prisma.terreniTrenchSegment.count({ where: { projectId } }),
      ]);
    const recentReports = await this.state.reportViews(this.prisma, mine);
    // Raporti v2 (canvas p. 7): "Duhet korrigjuar", my returned reports
    // no other report has replaced yet.
    const v2 = raportiV2Enabled();
    const toCorrect = v2
      ? await this.state.reportViews(
          this.prisma,
          await this.prisma.terreniReport.findMany({
            where: {
              reporterId: actor.user.id,
              projectId,
              deletedAt: null,
              status: TerreniReportStatus.REJECTED,
              supersededBy: { none: { deletedAt: null } },
            },
            orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
            take: 20,
            include: reportInclude,
          }),
        )
      : undefined;
    const v2Fields = v2 ? { raportiV2: true, toCorrect } : {};
    if (!progress || !loaded.blueprint) {
      return {
        user: me,
        project: projectHeader(loaded.project),
        today,
        gateOpen: false,
        hasReportToday: hasReportToday > 0,
        phasesInProgress: [],
        reportablePhases: [],
        recentReports,
        ...v2Fields,
      };
    }
    // Raporti v2: the unit grids of the form travel with the cards, so the
    // phone has them offline too.
    const units = raportiV2Enabled()
      ? await this.state.formUnits(this.prisma, loaded)
      : null;
    const cards: ReporterPhaseCard[] = [];
    for (const phase of loaded.phases) {
      const p = progress.phases.find((x) => x.code === phase.code)!;
      if (phase.templatePhase.section !== 'TERREN' || !p.applicable) continue;
      if (p.status === 'kryer') continue;
      const stepsByCode = new Map(p.steps.map((s) => [s.code, s]));
      const t = phase.templatePhase;
      cards.push({
        phase: { ...phaseRef(t), title: t.title },
        status: p.status,
        isSequential: t.isSequential,
        unit:
          t.unitCode && t.unitQuantityKey
            ? {
                code: t.unitCode,
                label: t.unitLabel,
                quantityKey: t.unitQuantityKey,
              }
            : null,
        progress: p,
        steps: sortedSteps(phase)
          .filter((s) => stepsByCode.get(s.code)?.applicable)
          .map((s) => stepView(s, stepsByCode.get(s.code)!)),
        photosRequired: minPhotosFor(phase.code, loaded.templateCode),
        engineer: phase.responsibleUser?.fullName ?? null,
        tableLabels: tables.map((x) => x.label),
        segmentCount: segments,
        ...(roofCard && { roof: roofCard, templateCode: loaded.templateCode }),
        ...(units && { units: units[phase.code] ?? {} }),
      });
    }
    return {
      user: me,
      project: projectHeader(loaded.project),
      today,
      gateOpen: progress.gateOpen,
      hasReportToday: hasReportToday > 0,
      phasesInProgress: progress.gateOpen
        ? cards.filter((c) => c.status === 'ne_pune')
        : [],
      reportablePhases: progress.gateOpen ? cards : [],
      recentReports,
      ...v2Fields,
    };
  }

  // ---------- Blueprint (manage) ----------

  /** POST /terreni/projects/:projectId/blueprint (idempotent, TOKE only). */
  async instantiate(
    projectId: number,
    dto: InstantiateInput,
    actor: TerreniContext,
  ): Promise<ProjectDetail> {
    const created = await this.prisma.$transaction(async (tx) => {
      const project = await this.state.project(tx, projectId);
      const existing = await tx.terreniBlueprint.findUnique({
        where: { projectId },
        select: { projectId: true, template: { select: { code: true } } },
      });
      // The mount type's template: toke-v1, kulm-v1 (KULM and FABRIKE with
      // TERRENI_KULM_V1 on), or none — then the project keeps its notice.
      const templateCode = await this.template.codeFor(project.mountType);
      if (existing) {
        // Phases opened under another mount type are never replaced here.
        if (templateCode && existing.template.code !== templateCode) {
          throw new ConflictException(OTHER_TEMPLATE_OPEN);
        }
        return false;
      }
      if (!templateCode) {
        throw new ConflictException(
          kulmEnabled() ? `${noticeFor(project.mountType)}.` : NOT_TOKE,
        );
      }
      const isRoof = isRoofTemplate(templateCode);
      const [template, engine] = await Promise.all([
        this.template.load(templateCode),
        this.template.engineTemplate(templateCode),
      ]);
      const quantities = this.checkQuantities(
        dto.quantities ?? {},
        engine.quantityKeys,
      );
      // Roof: the fields and strings come from the configuration, and
      // panele, stringje and fusha follow from it.
      let roofConfig: RoofConfig | null = null;
      if (isRoof) {
        if (!dto.roof) throw new BadRequestException(ROOF_CONFIG_REQUIRED);
        const totalStrings = dto.roof.stringsPerField.reduce(
          (n, s) => n + s,
          0,
        );
        roofConfig = {
          fields: dto.roof.stringsPerField.map((strings, i) => ({
            id: fieldLabelAt(i),
            strings,
          })),
          stringsPerInverter: spreadStrings(totalStrings, dto.roof.inverters),
          panelsPerString: dto.roof.panelsPerString,
        };
        Object.assign(quantities, roofQuantities(roofConfig), {
          invertere: dto.roof.inverters,
        });
      }
      const options: Record<string, boolean> = Object.fromEntries(
        engine.optionKeys.map((k) => [k, true]),
      );
      for (const [key, value] of Object.entries(dto.options ?? {})) {
        if (!engine.optionKeys.includes(key)) {
          throw new BadRequestException(OPTION_INVALID);
        }
        options[key] = value !== false;
      }
      const blocks = this.checkBlocks(dto.blocks ?? []);
      const workdays = this.checkWorkdays(dto.workdays);
      const fieldStart = dto.fieldStart ?? null;
      const plannedEnd = dto.plannedEnd ?? null;
      this.checkDates(fieldStart, plannedEnd);

      await tx.terreniBlueprint.create({
        data: {
          projectId,
          templateId: template.id,
          options: asJson(options),
          quantities: asJson(quantities),
          quantitiesNote: dto.quantitiesNote?.trim() || null,
          blocks: asJson(blocks),
          ...(roofConfig && { roofConfig: asJson(roofConfig) }),
          workdays,
          fieldStart: fieldStart ? toDbDay(fieldStart) : null,
          plannedEnd: plannedEnd ? toDbDay(plannedEnd) : null,
          createdById: actor.user.id,
        },
      });
      await tx.terreniPhase.createMany({
        data: template.phases.map((p) => ({
          projectId,
          templatePhaseId: p.id,
          code: p.code,
          status:
            p.optionKey && options[p.optionKey] === false
              ? TerreniPhaseStatus.NUK_APLIKOHET
              : TerreniPhaseStatus.PLANIFIKUAR,
        })),
      });
      const phases = await tx.terreniPhase.findMany({
        where: { projectId },
        select: { id: true, templatePhaseId: true },
      });
      const phaseId = new Map(phases.map((p) => [p.templatePhaseId, p.id]));
      await tx.terreniStep.createMany({
        data: template.phases.flatMap((p) =>
          p.steps.map((s) => ({
            projectPhaseId: phaseId.get(p.id)!,
            templateStepId: s.id,
            code: s.code,
          })),
        ),
      });
      await tx.terreniPhaseCheck.createMany({
        data: template.phases.flatMap((p) =>
          p.checks
            .filter((c) => c.status !== 'FSHIRE')
            .map((c) => ({
              projectPhaseId: phaseId.get(p.id)!,
              templateCheckId: c.id,
            })),
        ),
      });
      if (roofConfig) {
        await this.createRoof(
          tx,
          projectId,
          roofConfig,
          quantities.uprofila ?? 0,
        );
        const track = (template.parallelTrack ??
          null) as KulmParallelTrack | null;
        if (track) {
          await tx.terreniPermitStep.createMany({
            data: track.steps.map((s) => ({
              projectId,
              code: s.code,
              sort: s.sort,
            })),
          });
        }
      } else {
        await tx.terreniTable.createMany({
          data: tablesFromBlocks(blocks).map((t) => ({ projectId, ...t })),
        });
        await tx.terreniTrenchSegment.createMany({
          data: segmentsFromLength(quantities.kanale ?? 0).map((s) =>
            this.segmentData(projectId, s),
          ),
        });
      }
      await audit(tx, {
        projectId,
        tableName: 'TerreniBlueprint',
        rowId: projectId,
        action: 'blueprint.instantiated',
        actorId: actor.user.id,
        after: {
          options,
          quantities,
          blocks,
          ...(roofConfig && { roofConfig }),
          workdays,
          fieldStart,
          plannedEnd,
        },
      });
      await logActivity(
        tx,
        projectId,
        actor.user.id,
        `Fazat e punës në ${isRoof ? 'kulm' : 'tokë'} u krijuan (${template.phases.length} faza)`,
      );
      return true;
    }, TX);
    if (created) this.events.emit({ type: 'plan.updated', projectId });
    return this.detail(projectId, actor);
  }

  /** PATCH /terreni/projects/:projectId/options/:key */
  async setOption(
    projectId: number,
    key: string,
    dto: SetOptionInput,
    actor: TerreniContext,
  ): Promise<ProjectDetail> {
    await this.prisma.$transaction(async (tx) => {
      const loaded = await this.state.loadWithBlueprint(tx, projectId);
      if (!loaded.template.optionKeys.includes(key)) {
        throw new BadRequestException(OPTION_INVALID);
      }
      const before = optionsOf(loaded.blueprint);
      const value = dto.value !== false;
      if ((before[key] ?? true) === value) return;
      const after = { ...before, [key]: value };
      await tx.terreniBlueprint.update({
        where: { projectId },
        data: { options: asJson(after) },
      });
      // The option's phases follow it; a KRYER phase is left as it is.
      for (const phase of loaded.phases) {
        if (phase.templatePhase.optionKey !== key) continue;
        if (!value && phase.status !== TerreniPhaseStatus.KRYER) {
          if (phase.status !== TerreniPhaseStatus.NUK_APLIKOHET) {
            await tx.terreniPhase.update({
              where: { id: phase.id },
              data: { status: TerreniPhaseStatus.NUK_APLIKOHET },
            });
          }
        } else if (value && phase.status === TerreniPhaseStatus.NUK_APLIKOHET) {
          const started =
            phase.actualStart !== null ||
            num(phase.doneQty) > 0 ||
            phase.steps.some((s) => s.isDone || num(s.doneQty) > 0);
          await tx.terreniPhase.update({
            where: { id: phase.id },
            data: {
              status: started
                ? TerreniPhaseStatus.NE_PUNE
                : TerreniPhaseStatus.PLANIFIKUAR,
            },
          });
        }
      }
      await audit(tx, {
        projectId,
        tableName: 'TerreniBlueprint',
        rowId: projectId,
        action: 'option.set',
        actorId: actor.user.id,
        before: { [key]: before[key] ?? true },
        after: { [key]: value },
      });
      const label = await this.optionLabel(key);
      await logActivity(
        tx,
        projectId,
        actor.user.id,
        `Opsioni «${label}» u ${value ? 'aktivizua' : 'çaktivizua'} në Terreni`,
      );
    });
    this.events.emit({ type: 'plan.updated', projectId });
    return this.detail(projectId, actor);
  }

  /** PUT /terreni/projects/:projectId/quantities */
  async setQuantities(
    projectId: number,
    dto: SetQuantitiesInput,
    actor: TerreniContext,
  ): Promise<ProjectDetail> {
    await this.prisma.$transaction(async (tx) => {
      const loaded = await this.state.loadWithBlueprint(tx, projectId);
      const { template, blueprint, phases } = loaded;
      const sent = this.checkQuantities(dto.quantities, template.quantityKeys);
      const before = quantitiesOf(blueprint);
      const after = { ...before, ...sent };
      if (loaded.roof) {
        for (const key of ROOF_STRUCTURE_KEYS) {
          if ((after[key] ?? 0) !== (before[key] ?? 0)) {
            throw new ConflictException(ROOF_STRUCTURE_LOCKED);
          }
        }
      }
      // A target below what is already done is refused.
      for (const phase of phases) {
        const enginePhase = template.phases.find((p) => p.code === phase.code)!;
        const state = loaded.state.phases.find((p) => p.code === phase.code)!;
        if (enginePhase.unitQuantityKey) {
          const target = after[enginePhase.unitQuantityKey] ?? 0;
          const done = phaseDoneQty(enginePhase, state);
          if (done > target) {
            throw new ConflictException(
              `Sasia e re për "${enginePhase.unitQuantityKey}" (${target}) është më e vogël se sa është kryer te faza ${enginePhase.nr} (${done}).`,
            );
          }
        }
        for (const step of enginePhase.steps) {
          if (step.kind !== 'unit' || !step.unitQuantityKey) continue;
          const target = after[step.unitQuantityKey] ?? 0;
          const done =
            state.steps.find((s) => s.code === step.code)?.doneQty ?? 0;
          if (done > target) {
            const nr = phase.steps.find((s) => s.code === step.code)
              ?.templateStep.nr;
            throw new ConflictException(
              `Sasia e re për "${step.unitQuantityKey}" (${target}) është më e vogël se sa është kryer te ${nr ?? step.code} (${done}).`,
            );
          }
        }
      }
      await tx.terreniBlueprint.update({
        where: { projectId },
        data: {
          quantities: asJson(after),
          ...(dto.note !== undefined && {
            quantitiesNote: dto.note?.trim() || null,
          }),
        },
      });
      if (loaded.roof && (before.uprofila ?? 0) !== (after.uprofila ?? 0)) {
        await this.retargetUprofila(
          tx,
          projectId,
          blueprint.roofConfig as unknown as RoofConfig,
          after.uprofila ?? 0,
        );
      }
      if (!loaded.roof && (before.kanale ?? 0) !== (after.kanale ?? 0)) {
        await this.regenerateSegments(
          tx,
          projectId,
          after.kanale ?? 0,
          {
            ...loaded.state,
            quantities: after,
          },
          template,
        );
      }
      await audit(tx, {
        projectId,
        tableName: 'TerreniBlueprint',
        rowId: projectId,
        action: 'quantities.set',
        actorId: actor.user.id,
        before,
        after,
      });
      await logActivity(
        tx,
        projectId,
        actor.user.id,
        'Sasitë e projektit në Terreni u ndryshuan',
      );
    });
    this.events.emit({ type: 'plan.updated', projectId });
    return this.detail(projectId, actor);
  }

  /** PUT /terreni/projects/:projectId/blocks */
  async setBlocks(
    projectId: number,
    dto: SetBlocksInput,
    actor: TerreniContext,
  ): Promise<HartaView> {
    const loaded = await this.prisma.$transaction(async (tx) => {
      const loaded = await this.state.loadWithBlueprint(tx, projectId);
      const blocks = this.checkBlocks(dto.blocks);
      const wanted = tablesFromBlocks(blocks);
      const wantedLabels = new Set(wanted.map((t) => t.label));
      const existing = await tx.terreniTable.findMany({
        where: { projectId },
      });
      const gone = existing.filter((t) => !wantedLabels.has(t.label));
      const busy = gone.find(
        (t) => t.structureStep > 0 || t.panelsMounted > 0 || t.clampsChecked,
      );
      if (busy) {
        throw new ConflictException(
          `Tabela ${busy.label} ka punë të raportuar; zvogëloni bllokun vetëm pasi të korrigjohet raporti.`,
        );
      }
      if (gone.length) {
        await tx.terreniTable.deleteMany({
          where: { id: { in: gone.map((t) => t.id) } },
        });
      }
      const have = new Set(existing.map((t) => t.label));
      const missing = wanted.filter((t) => !have.has(t.label));
      if (missing.length) {
        await tx.terreniTable.createMany({
          data: missing.map((t) => ({ projectId, ...t })),
        });
      }
      await tx.terreniBlueprint.update({
        where: { projectId },
        data: { blocks: asJson(blocks) },
      });
      // The totals already approved fill the new tables in order.
      await this.resyncTables(tx, projectId, loaded.template, loaded.state);
      await audit(tx, {
        projectId,
        tableName: 'TerreniBlueprint',
        rowId: projectId,
        action: 'blocks.set',
        actorId: actor.user.id,
        before: blocksOf(loaded.blueprint),
        after: blocks,
      });
      return this.state.load(tx, projectId);
    }, TX);
    this.events.emit({ type: 'plan.updated', projectId });
    return this.state.harta(this.prisma, loaded);
  }

  /** PATCH /terreni/projects/:projectId/plan */
  async setPlan(
    projectId: number,
    dto: PlanInput,
    actor: TerreniContext,
  ): Promise<ProjectDetail> {
    await this.prisma.$transaction(async (tx) => {
      const loaded = await this.state.loadWithBlueprint(tx, projectId);
      const bp = loaded.blueprint;
      const fieldStart =
        dto.fieldStart === undefined ? isoDay(bp.fieldStart) : dto.fieldStart;
      const plannedEnd =
        dto.plannedEnd === undefined ? isoDay(bp.plannedEnd) : dto.plannedEnd;
      this.checkDates(fieldStart, plannedEnd);
      const before = {
        workdays: bp.workdays,
        fieldStart: isoDay(bp.fieldStart),
        plannedEnd: isoDay(bp.plannedEnd),
        phases: loaded.phases
          .filter((p) => p.planStart || p.planEnd)
          .map((p) => ({
            code: p.code,
            planStart: isoDay(p.planStart),
            planEnd: isoDay(p.planEnd),
          })),
      };
      await tx.terreniBlueprint.update({
        where: { projectId },
        data: {
          ...(dto.workdays !== undefined && {
            workdays: this.checkWorkdays(dto.workdays),
          }),
          ...(dto.fieldStart !== undefined && {
            fieldStart: fieldStart ? toDbDay(fieldStart) : null,
          }),
          ...(dto.plannedEnd !== undefined && {
            plannedEnd: plannedEnd ? toDbDay(plannedEnd) : null,
          }),
        },
      });
      for (const p of dto.phases ?? []) {
        const phase = this.state.phaseOf(loaded, p.code);
        const start =
          p.planStart === undefined ? isoDay(phase.planStart) : p.planStart;
        const end = p.planEnd === undefined ? isoDay(phase.planEnd) : p.planEnd;
        this.checkDates(start, end);
        await tx.terreniPhase.update({
          where: { id: phase.id },
          data: {
            planStart: start ? toDbDay(start) : null,
            planEnd: end ? toDbDay(end) : null,
          },
        });
      }
      const after = await this.state.loadWithBlueprint(tx, projectId);
      await audit(tx, {
        projectId,
        tableName: 'TerreniBlueprint',
        rowId: projectId,
        action: 'plan.set',
        actorId: actor.user.id,
        before,
        after: {
          workdays: after.blueprint.workdays,
          fieldStart: isoDay(after.blueprint.fieldStart),
          plannedEnd: isoDay(after.blueprint.plannedEnd),
          phases: after.phases
            .filter((p) => p.planStart || p.planEnd)
            .map((p) => ({
              code: p.code,
              planStart: isoDay(p.planStart),
              planEnd: isoDay(p.planEnd),
            })),
        },
      });
    });
    this.events.emit({ type: 'plan.updated', projectId });
    return this.detail(projectId, actor);
  }

  /** PATCH /terreni/projects/:projectId/mount-type */
  async setMountType(
    projectId: number,
    dto: MountTypeInput,
    actor: TerreniContext,
  ): Promise<ProjectDetail> {
    await this.prisma.$transaction(async (tx) => {
      const project = await this.state.project(tx, projectId);
      if (project.mountType === dto.mountType) return;
      // Started phases lock the type to the ones their template serves
      // (ground stays ground; a roof may still move between KULM and FABRIKE).
      const [fromCode, toCode] = await Promise.all([
        this.template.codeFor(project.mountType),
        this.template.codeFor(dto.mountType),
      ]);
      if (fromCode !== null && fromCode !== toCode) {
        const started = await tx.terreniPhase.count({
          where: {
            projectId,
            status: {
              in: [TerreniPhaseStatus.NE_PUNE, TerreniPhaseStatus.KRYER],
            },
          },
        });
        if (started > 0) {
          throw new ConflictException(
            isRoofTemplate(fromCode)
              ? MOUNT_TYPE_LOCKED_ROOF
              : MOUNT_TYPE_LOCKED,
          );
        }
      }
      await tx.project.update({
        where: { id: projectId },
        data: { mountType: dto.mountType },
      });
      await audit(tx, {
        projectId,
        tableName: 'Project',
        rowId: projectId,
        action: 'project.mountType',
        actorId: actor.user.id,
        before: { mountType: project.mountType },
        after: { mountType: dto.mountType },
      });
      await logActivity(
        tx,
        projectId,
        actor.user.id,
        `Lloji i montimit: ${MOUNT_TYPE_LABELS[project.mountType]} → ${MOUNT_TYPE_LABELS[dto.mountType]}`,
      );
    });
    this.events.emit({ type: 'plan.updated', projectId });
    return this.detail(projectId, actor);
  }

  // ---------- Phases, steps, checks ----------

  /** PATCH /terreni/projects/:projectId/phases/:code/status */
  async setPhaseStatus(
    projectId: number,
    code: string,
    dto: PhaseStatusInput,
    actor: TerreniContext,
  ): Promise<PhaseView> {
    await this.prisma.$transaction(async (tx) => {
      await this.lockPhase(tx, projectId, code);
      const loaded = await this.state.loadWithBlueprint(tx, projectId);
      const phase = this.state.phaseOf(loaded, code);
      const t = phase.templatePhase;
      const enginePhase = loaded.template.phases.find((p) => p.code === code)!;
      const state = loaded.state.phases.find((p) => p.code === code)!;
      const progress = phaseProgress(enginePhase, state, loaded.state, {
        today: loaded.today,
      });
      if (!progress.applicable) {
        throw new ConflictException(MESSAGES.notApplicable(t.nr));
      }
      const before = phaseSnapshot(phase);
      const today = toDbDay(loaded.today);

      if (dto.status === 'KRYER') {
        if (phase.status === TerreniPhaseStatus.KRYER) return;
        const reason = dto.reason?.trim() || null;
        const override = !progress.canMarkDone;
        if (override && !reason) {
          throw new ConflictException(
            `Faza nuk mund të mbyllet: ${progress.blockers.join(' ')} Shkruani arsyen për ta mbyllur gjithsesi.`,
          );
        }
        await tx.terreniPhase.update({
          where: { id: phase.id },
          data: {
            status: TerreniPhaseStatus.KRYER,
            actualStart: phase.actualStart ?? today,
            actualEnd: today,
            doneById: actor.user.id,
            doneReason: override ? reason : null,
          },
        });
        const after = { ...before, status: 'KRYER', actualEnd: loaded.today };
        await audit(tx, {
          projectId,
          tableName: 'TerreniPhase',
          rowId: phase.id,
          action: 'phase.status',
          actorId: actor.user.id,
          before,
          after,
        });
        if (override) {
          await audit(tx, {
            projectId,
            tableName: 'TerreniPhase',
            rowId: phase.id,
            action: 'phase.override',
            actorId: actor.user.id,
            before: { blockers: progress.blockers },
            after: { reason },
          });
        }
        await logActivity(
          tx,
          projectId,
          actor.user.id,
          `Faza ${t.nr} ${t.shortTitle} u shënua e kryer në Terreni${override ? ` (me arsye: ${reason})` : ''}`,
        );
        await this.applyStageLinks(tx, projectId, enginePhase, actor.user.id);
        // A këst waiting on this phase becomes "gati" (Financa v2 signal).
        await this.financeContracts.onPhaseDone(
          tx,
          projectId,
          `terreni:${code}`,
          actor.user.id,
        );
        return;
      }

      // Reopen.
      const status =
        dto.status === 'NE_PUNE'
          ? TerreniPhaseStatus.NE_PUNE
          : TerreniPhaseStatus.PLANIFIKUAR;
      if (phase.status === status) return;
      await tx.terreniPhase.update({
        where: { id: phase.id },
        data: {
          status,
          actualStart:
            status === TerreniPhaseStatus.NE_PUNE
              ? (phase.actualStart ?? today)
              : null,
          actualEnd: null,
          doneById: null,
          doneReason: null,
        },
      });
      await audit(tx, {
        projectId,
        tableName: 'TerreniPhase',
        rowId: phase.id,
        action: 'phase.status',
        actorId: actor.user.id,
        before,
        after: { ...before, status, actualEnd: null, doneReason: null },
      });
      await logActivity(
        tx,
        projectId,
        actor.user.id,
        `Faza ${t.nr} ${t.shortTitle} u ${status === TerreniPhaseStatus.NE_PUNE ? 'vu në punë' : 'kthye në planifikim'} në Terreni`,
      );
    });
    this.events.emit({ type: 'phase.updated', projectId, phaseCode: code });
    return this.phaseViewOf(projectId, code);
  }

  /**
   * A phase in KRYER ticks the project's stage steps (terreni-stage-links)
   * and moves the project forward to their stage, never backwards.
   */
  private async applyStageLinks(
    tx: Tx,
    projectId: number,
    phase: EnginePhase,
    actorId: number,
  ) {
    const bp = await tx.terreniBlueprint.findUnique({
      where: { projectId },
      select: { template: { select: { code: true } } },
    });
    const links = stageLinksFor(bp?.template.code);
    const steps = links[phase.code];
    if (!steps?.length) return;
    const items = await tx.projectChecklistItem.findMany({
      where: {
        projectId,
        code: { in: steps },
        state: { not: ChecklistState.DONE },
      },
      select: { id: true, code: true, label: true },
    });
    if (items.length) {
      const now = new Date();
      await tx.projectChecklistItem.updateMany({
        where: { id: { in: items.map((i) => i.id) } },
        data: { state: ChecklistState.DONE, doneAt: now, doneById: actorId },
      });
      await tx.projectActivity.createMany({
        data: items.map((i) => ({
          projectId,
          userId: actorId,
          text: `U shënua nga Terreni: ${i.code} ${i.label}`,
        })),
      });
      for (const i of items) {
        if (i.code)
          await this.financeContracts.onPhaseDone(
            tx,
            projectId,
            `checklist:${i.code}`,
            actorId,
          );
      }
    }
    const project = await tx.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { stage: true },
    });
    const target = stageForDonePhases([phase.code], links);
    if (target && stageIndex(target) > stageIndex(project.stage)) {
      await this.projectsService.changeStageIn(
        tx,
        projectId,
        {
          stage: target,
          force: true,
          reason: stageMoveReason(phase.nr, phase.shortTitle),
        },
        actorId,
      );
    } else if (steps.includes(HANDOVER_STEP)) {
      // Already in "Kyçja & dorëzimi": 5.3 ticked wins the deal.
      await syncOutcomeFromHandover(tx, projectId, actorId);
    }
  }

  /** PATCH /terreni/projects/:projectId/phases/:code */
  async patchPhase(
    projectId: number,
    code: string,
    dto: PhasePatchInput,
    _actor: TerreniContext,
  ): Promise<PhaseView> {
    await this.prisma.$transaction(async (tx) => {
      const loaded = await this.state.loadWithBlueprint(tx, projectId);
      const phase = this.state.phaseOf(loaded, code);
      if (dto.responsibleUserId != null) {
        const user = await tx.user.findUnique({
          where: { id: dto.responsibleUserId },
          select: { id: true, active: true },
        });
        if (!user || !user.active) {
          throw new BadRequestException('Përdoruesi nuk u gjet');
        }
      }
      await tx.terreniPhase.update({
        where: { id: phase.id },
        data: {
          ...(dto.responsibleText !== undefined && {
            responsibleText: dto.responsibleText?.trim() || null,
          }),
          ...(dto.responsibleUserId !== undefined && {
            responsibleUserId: dto.responsibleUserId,
          }),
          ...(dto.notes !== undefined && { notes: dto.notes?.trim() || null }),
        },
      });
    });
    this.events.emit({ type: 'phase.updated', projectId, phaseCode: code });
    return this.phaseViewOf(projectId, code);
  }

  /** PATCH /terreni/projects/:projectId/steps/:code/done */
  async setStepDone(
    projectId: number,
    code: string,
    dto: StepDoneInput,
    actor: TerreniContext,
  ): Promise<StepView> {
    const phaseCode = code.split('.')[0];
    await this.prisma.$transaction(async (tx) => {
      await this.lockPhase(tx, projectId, phaseCode);
      const loaded = await this.state.loadWithBlueprint(tx, projectId);
      const phase = this.state.phaseOf(loaded, phaseCode);
      const step = phase.steps.find((s) => s.code === code);
      if (!step) throw new NotFoundException(STEP_NOT_FOUND);
      const t = phase.templatePhase;
      const enginePhase = loaded.template.phases.find(
        (p) => p.code === phaseCode,
      )!;
      const engineStep = enginePhase.steps.find((s) => s.code === code)!;
      const state = loaded.state.phases.find((p) => p.code === phaseCode)!;
      const progress = phaseProgress(enginePhase, state, loaded.state, {
        today: loaded.today,
      });
      if (!progress.applicable) {
        throw new ConflictException(MESSAGES.notApplicable(t.nr));
      }
      if (phase.status === TerreniPhaseStatus.KRYER) {
        throw new ConflictException(
          `Faza ${t.nr} është e kryer: hapeni përsëri për ta ndryshuar.`,
        );
      }
      if (engineStep.kind !== 'check') {
        throw new ConflictException(
          `Nënfaza ${step.templateStep.nr} raportohet me sasi, jo me ✓.`,
        );
      }
      if (!progress.steps.find((s) => s.code === code)?.applicable) {
        throw new ConflictException(MESSAGES.stepNotApplicable(code));
      }
      if (step.isDone === dto.isDone) return;
      await tx.terreniStep.update({
        where: { id: step.id },
        data: {
          isDone: dto.isDone,
          doneAt: dto.isDone ? new Date() : null,
          doneById: dto.isDone ? actor.user.id : null,
        },
      });
      if (dto.isDone && phase.status === TerreniPhaseStatus.PLANIFIKUAR) {
        await tx.terreniPhase.update({
          where: { id: phase.id },
          data: {
            status: TerreniPhaseStatus.NE_PUNE,
            actualStart: phase.actualStart ?? toDbDay(loaded.today),
          },
        });
      }
    });
    this.events.emit({ type: 'phase.updated', projectId, phaseCode });
    return this.stepViewOf(projectId, code);
  }

  /** PATCH /terreni/projects/:projectId/steps/:code/title */
  async setStepTitle(
    projectId: number,
    code: string,
    dto: StepTitleInput,
    actor: TerreniContext,
  ): Promise<StepView> {
    const phaseCode = code.split('.')[0];
    await this.prisma.$transaction(async (tx) => {
      const loaded = await this.state.loadWithBlueprint(tx, projectId);
      const phase = this.state.phaseOf(loaded, phaseCode);
      const step = phase.steps.find((s) => s.code === code);
      if (!step) throw new NotFoundException(STEP_NOT_FOUND);
      if (!step.templateStep.isEditableSlot) {
        throw new ConflictException(ONLY_SLOTS);
      }
      const title = dto.title.trim();
      await tx.terreniStep.update({
        where: { id: step.id },
        data: { titleOverride: title },
      });
      await audit(tx, {
        projectId,
        tableName: 'TerreniStep',
        rowId: step.id,
        action: 'step.title',
        actorId: actor.user.id,
        before: { title: step.titleOverride ?? step.templateStep.title },
        after: { title },
      });
    });
    this.events.emit({ type: 'phase.updated', projectId, phaseCode });
    return this.stepViewOf(projectId, code);
  }

  /** PATCH /terreni/checks/:checkId */
  async setCheck(
    checkId: number,
    dto: CheckInput,
    actor: TerreniContext,
  ): Promise<CheckView> {
    const { projectId, code } = await this.prisma.$transaction(async (tx) => {
      const check = await tx.terreniPhaseCheck.findUnique({
        where: { id: checkId },
        include: {
          templateCheck: true,
          doneBy: { select: { id: true, fullName: true } },
          projectPhase: {
            select: { projectId: true, code: true, status: true },
          },
        },
      });
      if (!check || check.templateCheck.status === 'FSHIRE') {
        throw new NotFoundException(CHECK_NOT_FOUND);
      }
      await tx.terreniPhaseCheck.update({
        where: { id: checkId },
        data: {
          isDone: dto.isDone,
          doneAt: dto.isDone
            ? check.isDone
              ? check.doneAt
              : new Date()
            : null,
          doneById: dto.isDone
            ? check.isDone
              ? check.doneById
              : actor.user.id
            : null,
          ...(dto.note !== undefined && { note: dto.note?.trim() || null }),
        },
      });
      return {
        projectId: check.projectPhase.projectId,
        code: check.projectPhase.code,
      };
    });
    this.events.emit({ type: 'phase.updated', projectId, phaseCode: code });
    const row = await this.prisma.terreniPhaseCheck.findUniqueOrThrow({
      where: { id: checkId },
      include: {
        templateCheck: true,
        doneBy: { select: { id: true, fullName: true } },
      },
    });
    return checkView(row);
  }

  // ---------- Problems ----------

  /** GET /terreni/projects/:projectId/problems */
  async problems(
    projectId: number,
    status: 'HAPUR' | 'ZGJIDHUR' | undefined,
    _actor: TerreniContext,
  ): Promise<ProblemView[]> {
    await this.state.project(this.prisma, projectId);
    const rows = await this.prisma.terreniProblem.findMany({
      where: { projectId, deletedAt: null, ...(status && { status }) },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: problemInclude,
    });
    return rows.map(problemView);
  }

  /** POST /terreni/projects/:projectId/problems */
  async openProblem(
    projectId: number,
    dto: OpenProblemInput,
    actor: TerreniContext,
  ): Promise<ProblemView> {
    const id = await this.prisma.$transaction(async (tx) => {
      const project = await this.state.project(tx, projectId);
      const phase = dto.phaseCode
        ? await tx.terreniPhase.findUnique({
            where: { projectId_code: { projectId, code: dto.phaseCode } },
            select: { id: true, templatePhase: { select: { nr: true } } },
          })
        : null;
      if (dto.phaseCode && !phase) throw new NotFoundException(PHASE_NOT_FOUND);
      const row = await tx.terreniProblem.create({
        data: {
          projectId,
          projectPhaseId: phase?.id ?? null,
          text: dto.text.trim(),
          openedById: actor.user.id,
        },
      });
      await audit(tx, {
        projectId,
        tableName: 'TerreniProblem',
        rowId: row.id,
        action: 'problem.opened',
        actorId: actor.user.id,
        after: { text: row.text, phaseCode: dto.phaseCode ?? null },
      });
      await this.notifyProblem(
        tx,
        project.title,
        row.text,
        projectId,
        dto.phaseCode ?? null,
        actor.user.id,
      );
      await logActivity(
        tx,
        projectId,
        actor.user.id,
        `U hap problemi nga Terreni${phase ? ` (faza ${phase.templatePhase.nr})` : ''}: ${row.text.split('\n')[0].slice(0, 120)}`,
      );
      return row.id;
    });
    this.events.emit({
      type: 'problem.updated',
      projectId,
      phaseCode: dto.phaseCode ?? undefined,
    });
    return this.problemViewOf(id);
  }

  /** POST /terreni/problems/:problemId/resolve */
  async resolveProblem(
    problemId: number,
    dto: ResolveProblemInput,
    actor: TerreniContext,
  ): Promise<ProblemView> {
    const { projectId, phaseCode } = await this.prisma.$transaction(
      async (tx) => {
        const row = await tx.terreniProblem.findUnique({
          where: { id: problemId },
          include: { projectPhase: { select: { code: true } } },
        });
        if (!row || row.deletedAt)
          throw new NotFoundException(PROBLEM_NOT_FOUND);
        if (row.status === TerreniProblemStatus.ZGJIDHUR) {
          throw new ConflictException(PROBLEM_RESOLVED);
        }
        await tx.terreniProblem.update({
          where: { id: problemId },
          data: {
            status: TerreniProblemStatus.ZGJIDHUR,
            resolution: dto.resolution.trim(),
            resolvedById: actor.user.id,
            resolvedAt: new Date(),
          },
        });
        await audit(tx, {
          projectId: row.projectId,
          tableName: 'TerreniProblem',
          rowId: row.id,
          action: 'problem.resolved',
          actorId: actor.user.id,
          before: { status: row.status },
          after: { status: 'ZGJIDHUR', resolution: dto.resolution.trim() },
        });
        await logActivity(
          tx,
          row.projectId,
          actor.user.id,
          `U zgjidh problemi nga Terreni: ${row.text.split('\n')[0].slice(0, 120)}`,
        );
        return {
          projectId: row.projectId,
          phaseCode: row.projectPhase?.code ?? undefined,
        };
      },
    );
    this.events.emit({ type: 'problem.updated', projectId, phaseCode });
    return this.problemViewOf(problemId);
  }

  /** Reviewers (admins, Rroni, Agoni) hear of a new problem, except its author. */
  private async notifyProblem(
    tx: Tx,
    projectTitle: string,
    text: string,
    projectId: number,
    phaseCode: string | null,
    exceptUserId: number,
  ) {
    const reviewers = await tx.user.findMany({
      where: { ...REVIEWER_WHERE, NOT: { id: exceptUserId } },
      select: { id: true },
    });
    await this.notifications.notify(
      tx,
      reviewers.map((u) => u.id),
      {
        type: 'TERRENI_PROBLEM_OPENED',
        title: `Problem në terren: ${projectTitle}`,
        body: text.split('\n')[0].slice(0, 200),
        link: phaseCode
          ? `/terreni/${projectId}/faza/${phaseCode}`
          : `/terreni/${projectId}`,
      },
    );
  }

  // ---------- Members ----------

  /** GET /terreni/projects/:projectId/members */
  async members(
    projectId: number,
    _actor: TerreniContext,
  ): Promise<MemberView[]> {
    await this.state.project(this.prisma, projectId);
    return this.membersOf(this.prisma, projectId);
  }

  /** PUT /terreni/projects/:projectId/members */
  async setMembers(
    projectId: number,
    dto: MembersInput,
    actor: TerreniContext,
  ): Promise<MemberView[]> {
    const members = await this.prisma.$transaction(async (tx) => {
      await this.state.project(tx, projectId);
      // The last entry of a user wins.
      const wanted = new Map(dto.members.map((m) => [m.userId, m.role]));
      const users = await tx.user.findMany({
        where: { id: { in: [...wanted.keys()] } },
        select: { id: true, fullName: true, kind: true, active: true },
      });
      for (const [userId, role] of wanted) {
        const user = users.find((u) => u.id === userId);
        if (!user)
          throw new BadRequestException(`Përdoruesi ${userId} nuk u gjet`);
        if (!user.active) {
          throw new BadRequestException(`${user.fullName} është çaktivizuar.`);
        }
        if (role === 'RAPORTUES' && user.kind !== UserKind.FIELD_WORKER) {
          throw new BadRequestException(ONLY_FIELD_WORKERS_REPORT);
        }
        if (role !== 'RAPORTUES' && user.kind === UserKind.FIELD_WORKER) {
          throw new BadRequestException(FIELD_WORKERS_ONLY_REPORT);
        }
        if (role === 'RAPORTUES') {
          const elsewhere = await tx.terreniMember.findFirst({
            where: {
              userId,
              role: TerreniMemberRole.RAPORTUES,
              projectId: { not: projectId },
            },
            select: { project: { select: { title: true } } },
          });
          if (elsewhere) {
            throw new ConflictException(
              `Raportuesi është tashmë anëtar i projektit "${elsewhere.project.title}".`,
            );
          }
        }
      }
      const before = await tx.terreniMember.findMany({
        where: { projectId },
        select: { userId: true, role: true },
        orderBy: { userId: 'asc' },
      });
      await tx.terreniMember.deleteMany({
        where: { projectId, userId: { notIn: [...wanted.keys()] } },
      });
      for (const [userId, role] of wanted) {
        await tx.terreniMember.upsert({
          where: { projectId_userId: { projectId, userId } },
          create: { projectId, userId, role },
          update: { role },
        });
      }
      const after = [...wanted].map(([userId, role]) => ({ userId, role }));
      await audit(tx, {
        projectId,
        tableName: 'TerreniMember',
        rowId: projectId,
        action: 'members.set',
        actorId: actor.user.id,
        before,
        after,
      });
      return this.membersOf(tx, projectId);
    });
    this.events.emit({ type: 'plan.updated', projectId });
    return members;
  }

  private async membersOf(db: Db, projectId: number) {
    const rows = await db.terreniMember.findMany({
      where: { projectId },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      include: memberInclude,
    });
    return rows.map(memberView);
  }

  // ---------- Audit ----------

  /** GET /terreni/projects/:projectId/audit */
  async audit(
    projectId: number,
    cursor: string | undefined,
    limit: number,
    _actor: TerreniContext,
  ): Promise<AuditPage> {
    await this.state.project(this.prisma, projectId);
    const before = cursor ? Number(cursor) : undefined;
    if (cursor && !Number.isInteger(before)) {
      throw new BadRequestException('cursor nuk është i vlefshëm');
    }
    const rows = await this.prisma.terreniAudit.findMany({
      where: { projectId, ...(before && { id: { lt: before } }) },
      orderBy: { id: 'desc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const actorIds = [
      ...new Set(
        page.map((r) => r.actorId).filter((id): id is number => id !== null),
      ),
    ];
    const actors = actorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, fullName: true },
        })
      : [];
    const actorById = new Map(actors.map((a) => [a.id, a]));
    return {
      items: page.map((r) => ({
        id: r.id,
        projectId: r.projectId,
        tableName: r.tableName,
        rowId: r.rowId,
        action: r.action,
        actor: r.actorId === null ? null : (actorById.get(r.actorId) ?? null),
        before: r.before,
        after: r.after,
        at: r.at.toISOString(),
      })),
      nextCursor:
        rows.length > limit ? String(page[page.length - 1]!.id) : null,
    };
  }

  // ---------- Helpers ----------

  /** Keys ⊆ quantityKeys, values numbers ≥ 0 (400 otherwise). */
  // ---------- Roof projects: fields, strings, the permit track ----------

  /** The fields and strings of a new roof project, from its configuration. */
  private async createRoof(
    tx: Tx,
    projectId: number,
    config: RoofConfig,
    uprofilaTotal: number,
  ) {
    const roof = roofFromConfig(config, uprofilaTotal);
    await tx.terreniRoofField.createMany({
      data: roof.fields.map((f) => ({
        projectId,
        label: f.label,
        sort: f.sort,
        panelsTarget: f.panelsTarget,
        uprofilaTarget: f.uprofilaTarget,
      })),
    });
    const fields = await tx.terreniRoofField.findMany({
      where: { projectId },
      select: { id: true, label: true },
    });
    const fieldId = new Map(fields.map((f) => [f.label, f.id]));
    await tx.terreniString.createMany({
      data: roof.strings.map((s) => ({
        projectId,
        fieldId: fieldId.get(s.fieldLabel)!,
        name: s.name,
        inverter: s.inverter,
        nr: s.nr,
        sort: s.sort,
        panelsTarget: s.panelsTarget,
      })),
    });
  }

  /**
   * A new U-profile total is shared by the fields again (by their panels);
   * a field never gets fewer than it already has mounted.
   */
  private async retargetUprofila(
    tx: Tx,
    projectId: number,
    config: RoofConfig,
    uprofilaTotal: number,
  ) {
    const wanted = roofFromConfig(
      {
        ...config,
        fields: config.fields.map((f) => ({ ...f, uprofila: undefined })),
      },
      uprofilaTotal,
    ).fields;
    const rows = await tx.terreniRoofField.findMany({ where: { projectId } });
    for (const row of rows) {
      const target = wanted.find((f) => f.label === row.label)?.uprofilaTarget;
      if (target === undefined) continue;
      if (target < row.uprofilaDone) {
        throw new ConflictException(
          `Sasia e re e U-profilave i lë Fushës ${row.label} ${target}, më pak se sa janë montuar (${row.uprofilaDone}).`,
        );
      }
      if (target !== row.uprofilaTarget) {
        await tx.terreniRoofField.update({
          where: { id: row.id },
          data: { uprofilaTarget: target },
        });
      }
    }
  }

  /** PATCH /terreni/projects/:projectId/permit/:code — "Leja dhe kyçja". */
  async setPermitStep(
    projectId: number,
    code: string,
    dto: PermitStepInput,
    actor: TerreniContext,
  ): Promise<ProjectDetail> {
    await this.prisma.$transaction(async (tx) => {
      const loaded = await this.state.loadWithBlueprint(tx, projectId);
      if (!loaded.roof) throw new ConflictException(NO_PERMIT_TRACK);
      const row = await tx.terreniPermitStep.findUnique({
        where: { projectId_code: { projectId, code } },
      });
      if (!row) throw new NotFoundException(PERMIT_STEP_NOT_FOUND);
      const status = PERMIT_STATUS_DB[dto.status];
      // A step marked done without a date is done today.
      const doneDate =
        dto.status === 'kryer'
          ? toDbDay(dto.doneDate ?? isoDay(row.doneDate) ?? loaded.today)
          : dto.doneDate
            ? toDbDay(dto.doneDate)
            : null;
      const note = dto.note === undefined ? row.note : dto.note?.trim() || null;
      await tx.terreniPermitStep.update({
        where: { id: row.id },
        data: { status, doneDate, note, updatedById: actor.user.id },
      });
      await audit(tx, {
        projectId,
        tableName: 'TerreniPermitStep',
        rowId: row.id,
        action: 'permit.set',
        actorId: actor.user.id,
        before: {
          code,
          status: row.status,
          doneDate: isoDay(row.doneDate),
          note: row.note,
        },
        after: { code, status, doneDate: isoDay(doneDate), note },
      });
    });
    this.events.emit({ type: 'plan.updated', projectId });
    return this.detail(projectId, actor);
  }

  private checkQuantities(
    quantities: Record<string, unknown>,
    keys: string[],
  ): Record<string, number> {
    const result: Record<string, number> = {};
    for (const [key, raw] of Object.entries(quantities)) {
      if (!keys.includes(key)) {
        throw new BadRequestException(`Sasia "${key}" nuk njihet.`);
      }
      const value = typeof raw === 'string' ? Number(raw) : raw;
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new BadRequestException(
          `Sasia "${key}" duhet të jetë numër jo negativ.`,
        );
      }
      result[key] = Math.round(value * 100) / 100;
    }
    return result;
  }

  private checkBlocks(blocks: { id: string; tables: number }[]) {
    const seen = new Set<string>();
    for (const b of blocks) {
      if (seen.has(b.id)) {
        throw new BadRequestException(`Blloku "${b.id}" përsëritet.`);
      }
      seen.add(b.id);
    }
    return blocks.map((b) => ({ id: b.id, tables: Math.floor(b.tables) }));
  }

  private checkWorkdays(workdays: number[] | undefined) {
    const days = [...new Set(workdays ?? DEFAULT_WORKDAYS)].sort(
      (a, b) => a - b,
    );
    if (!days.length)
      throw new BadRequestException('Zgjidhni të paktën një ditë pune.');
    return days;
  }

  private checkDates(start: string | null, end: string | null) {
    if (start && end && end < start) {
      throw new ConflictException(PLAN_END_BEFORE_START);
    }
  }

  private async optionLabel(key: string) {
    const t = await this.template.load();
    const options = t.options as unknown as BlueprintOption[];
    return options.find((o) => o.key === key)?.label ?? key;
  }

  /** Serialises writers of one project phase (status, steps, approvals). */
  async lockPhase(tx: Tx, projectId: number, code: string) {
    await tx.$queryRaw`SELECT id FROM "TerreniPhase" WHERE "projectId" = ${projectId} AND "code" = ${code} FOR UPDATE`;
  }

  segmentData(projectId: number, s: SegmentState) {
    return {
      projectId,
      segIndex: s.segIndex,
      fromM: decimal(s.fromM),
      toM: decimal(s.toM),
      isOpen: s.isOpen,
      layersDone: s.layersDone,
    };
  }

  /**
   * New trench length: the segments are made again, the layers of the ones
   * that stay are kept, and the approved totals fill them.
   */
  private async regenerateSegments(
    tx: Tx,
    projectId: number,
    totalM: number,
    state: ProjectState,
    template: Loaded['template'],
  ) {
    const existing = await tx.terreniTrenchSegment.findMany({
      where: { projectId },
    });
    const byIndex = new Map(existing.map((s) => [s.segIndex, s]));
    const fresh = segmentsFromLength(totalM).map((s) => {
      const old = byIndex.get(s.segIndex);
      return old ? { ...s, isOpen: old.isOpen, layersDone: old.layersDone } : s;
    });
    const synced = syncSegments(fresh, hartaTotals(template, state));
    await tx.terreniTrenchSegment.deleteMany({ where: { projectId } });
    if (synced.length) {
      await tx.terreniTrenchSegment.createMany({
        data: synced.map((s) => this.segmentData(projectId, s)),
      });
    }
  }

  /** Re-fills the tables from the approved totals (after a block change). */
  private async resyncTables(
    tx: Tx,
    projectId: number,
    template: Loaded['template'],
    state: ProjectState,
  ) {
    const rows = await tx.terreniTable.findMany({ where: { projectId } });
    const synced = syncTables(
      rows.map((t) => this.tableState(t)),
      hartaTotals(template, state),
    );
    await this.writeTables(tx, rows, synced);
  }

  tableState(t: {
    block: string;
    nr: number;
    label: string;
    structureStep: number;
    panelsMounted: number;
    clampsChecked: boolean;
  }): TableState {
    return {
      block: t.block,
      nr: t.nr,
      label: t.label,
      structureStep: t.structureStep,
      panelsMounted: t.panelsMounted,
      clampsChecked: t.clampsChecked,
    };
  }

  /** Writes only the tables that changed. */
  async writeTables(
    tx: Tx,
    rows: {
      id: number;
      label: string;
      structureStep: number;
      panelsMounted: number;
      clampsChecked: boolean;
    }[],
    synced: TableState[],
  ) {
    const byLabel = new Map(rows.map((r) => [r.label, r]));
    for (const t of synced) {
      const row = byLabel.get(t.label);
      if (!row) continue;
      const panels = Math.round(t.panelsMounted);
      if (
        row.structureStep === t.structureStep &&
        row.panelsMounted === panels &&
        row.clampsChecked === t.clampsChecked
      ) {
        continue;
      }
      await tx.terreniTable.update({
        where: { id: row.id },
        data: {
          structureStep: t.structureStep,
          panelsMounted: panels,
          clampsChecked: t.clampsChecked,
        },
      });
    }
  }

  /** One phase's view, after a write. */
  async phaseViewOf(projectId: number, code: string): Promise<PhaseView> {
    const detail = await this.state.detail(this.prisma, projectId);
    const phase = detail.phases.find((p) => p.code === code);
    if (!phase) throw new NotFoundException(PHASE_NOT_FOUND);
    return phase;
  }

  private async stepViewOf(projectId: number, code: string): Promise<StepView> {
    const phase = await this.phaseViewOf(projectId, code.split('.')[0]);
    const step = phase.steps.find((s) => s.code === code);
    if (!step) throw new NotFoundException(STEP_NOT_FOUND);
    return step;
  }

  private async problemViewOf(id: number): Promise<ProblemView> {
    const row = await this.prisma.terreniProblem.findUniqueOrThrow({
      where: { id },
      include: problemInclude,
    });
    return problemView(row);
  }

  /**
   * Every live project with an open gate and a field phase in work: ground
   * projects, and roof projects once TERRENI_KULM_V1 is on.
   */
  async projectsExpectingReports(today: string) {
    const types: MountType[] = [];
    for (const type of Object.values(MountType)) {
      if (await this.template.codeFor(type)) types.push(type);
    }
    const projects = await this.prisma.project.findMany({
      where: {
        mountType: { in: types },
        outcome: DealOutcome.OPEN,
        terreniBlueprint: { isNot: null },
        terreniPhases: { some: { status: TerreniPhaseStatus.NE_PUNE } },
      },
      select: projectSelect,
    });
    const result: {
      project: (typeof projects)[number];
      workdays: number[];
      /** The field phases in work, by number ("8.3"). */
      phases: string[];
    }[] = [];
    for (const project of projects) {
      const bp = await this.prisma.terreniBlueprint.findUnique({
        where: { projectId: project.id },
        select: blueprintSelect,
      });
      if (!bp) continue;
      if (!(await this.template.serves(bp.template.code, project.mountType))) {
        continue;
      }
      const template = await this.template.engineTemplate(bp.template.code);
      const phases = sortedPhases(
        await this.prisma.terreniPhase.findMany({
          where: { projectId: project.id, custom: false },
          include: phaseInclude,
        }),
      );
      const progress = this.state.progressFromState(
        template,
        projectStateOf(bp, phases),
        today,
      );
      const inWork = progress.phases
        .filter((p) => p.status === 'ne_pune')
        .map((p) => template.phases.find((t) => t.code === p.code))
        .filter((t) => t?.section === 'terren');
      if (progress.gateOpen && inWork.length) {
        result.push({
          project,
          workdays: bp.workdays,
          phases: inWork.map((t) => t!.nr),
        });
      }
    }
    return result;
  }
}

export { BLUEPRINT_NOT_STARTED, PROJECT_NOT_FOUND };
