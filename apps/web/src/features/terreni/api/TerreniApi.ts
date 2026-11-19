import type {
  AuditPage,
  CheckInput,
  CheckReportResult,
  CheckView,
  DecideCheckInput,
  HartaView,
  InstantiateInput,
  MembersInput,
  MemberView,
  MountTypeInput,
  OpenProblemInput,
  PhasePatchInput,
  PhaseStatusInput,
  PhaseView,
  PhotoUploadResult,
  PermitStepInput,
  PlanInput,
  ProblemStatusCode,
  ProblemView,
  ProjectDetail,
  ProjectList,
  ReporterContext,
  ReportPage,
  ReportsQuery,
  ReportView,
  ResolveProblemInput,
  ReviewInput,
  ReviewQueue,
  ReviewResult,
  SetBlocksInput,
  SetQuantitiesInput,
  StepDoneInput,
  StepTitleInput,
  StepView,
  StreamToken,
  SubmitReportInput,
  SubmitReportResult,
  TemplateCheckView,
  TemplateView,
  TerreniMe,
} from '@/features/terreni/shared';

/** The text fields sent with a photo's bytes. */
export interface PhotoMeta {
  takenAt?: string | null;
  caption?: string | null;
}

/**
 * Everything the Terreni screens ask the server (docs/terreni-toke/api.md),
 * one method per endpoint. Two adapters: `mock` (the prototype's demo data,
 * computed with the shared engine) and `http` (the NestJS API). Screens
 * and hooks never import an adapter: they take the api from
 * createTerreniApi() in ./index.ts.
 *
 * Errors: an adapter rejects with an Error whose message is the Albanian
 * text the server sent (getApiErrorMessage() reads an axios error too).
 */
export interface TerreniApi {
  // ---------- Me, template ----------
  me(): Promise<TerreniMe>;
  /** The ground template, or the one named ("kulm-v1": roof projects). */
  template(code?: string): Promise<TemplateView>;
  decideCheck(
    checkId: number,
    input: DecideCheckInput,
  ): Promise<TemplateCheckView>;

  // ---------- Lists ----------
  listProjects(): Promise<ProjectList>;
  reviewQueue(): Promise<ReviewQueue>;

  // ---------- One project ----------
  project(projectId: number): Promise<ProjectDetail>;
  harta(projectId: number): Promise<HartaView>;
  instantiate(
    projectId: number,
    input: InstantiateInput,
  ): Promise<ProjectDetail>;
  setOption(
    projectId: number,
    key: string,
    value: boolean,
  ): Promise<ProjectDetail>;
  setQuantities(
    projectId: number,
    input: SetQuantitiesInput,
  ): Promise<ProjectDetail>;
  setBlocks(projectId: number, input: SetBlocksInput): Promise<HartaView>;
  setPlan(projectId: number, input: PlanInput): Promise<ProjectDetail>;
  setMountType(
    projectId: number,
    input: MountTypeInput,
  ): Promise<ProjectDetail>;
  /** Roof projects: one step of "Leja dhe kyçja". */
  setPermitStep(
    projectId: number,
    code: string,
    input: PermitStepInput,
  ): Promise<ProjectDetail>;

  // ---------- Phases, steps, checks ----------
  setPhaseStatus(
    projectId: number,
    code: string,
    input: PhaseStatusInput,
  ): Promise<PhaseView>;
  patchPhase(
    projectId: number,
    code: string,
    input: PhasePatchInput,
  ): Promise<PhaseView>;
  setStepDone(
    projectId: number,
    code: string,
    input: StepDoneInput,
  ): Promise<StepView>;
  setStepTitle(
    projectId: number,
    code: string,
    input: StepTitleInput,
  ): Promise<StepView>;
  setCheck(checkId: number, input: CheckInput): Promise<CheckView>;

  // ---------- Problems, members, audit ----------
  problems(
    projectId: number,
    status?: ProblemStatusCode,
  ): Promise<ProblemView[]>;
  openProblem(projectId: number, input: OpenProblemInput): Promise<ProblemView>;
  resolveProblem(
    problemId: number,
    input: ResolveProblemInput,
  ): Promise<ProblemView>;
  members(projectId: number): Promise<MemberView[]>;
  setMembers(projectId: number, input: MembersInput): Promise<MemberView[]>;
  audit(projectId: number, cursor?: string, limit?: number): Promise<AuditPage>;

  // ---------- Reports (office) ----------
  reports(projectId: number, query?: ReportsQuery): Promise<ReportPage>;
  report(reportId: string): Promise<ReportView>;
  submitReport(
    projectId: number,
    input: SubmitReportInput,
  ): Promise<SubmitReportResult>;
  checkReport(
    projectId: number,
    input: SubmitReportInput,
  ): Promise<CheckReportResult>;
  uploadPhoto(
    reportId: string,
    clientPhotoId: string,
    file: Blob,
    meta?: PhotoMeta,
  ): Promise<PhotoUploadResult>;
  review(reportId: string, input: ReviewInput): Promise<ReviewResult>;

  // ---------- Live events ----------
  eventsToken(): Promise<StreamToken>;
  /** The EventSource URL for a token; null when the adapter has no stream (mock). */
  eventsUrl(token: string): string | null;

  // ---------- Reporter (field worker, own project) ----------
  myContext(): Promise<ReporterContext>;
  myProject(): Promise<ProjectDetail>;
  myReports(limit?: number): Promise<ReportView[]>;
  myReport(reportId: string): Promise<ReportView>;
  submitMyReport(input: SubmitReportInput): Promise<SubmitReportResult>;
  checkMyReport(input: SubmitReportInput): Promise<CheckReportResult>;
  uploadMyPhoto(
    reportId: string,
    clientPhotoId: string,
    file: Blob,
    meta?: PhotoMeta,
  ): Promise<PhotoUploadResult>;
}

/** Thrown by an adapter method that has no server behind it yet. */
export class TerreniNotImplementedError extends Error {
  constructor(what: string) {
    super(`Terreni: ${what} nuk është ndërtuar ende.`);
    this.name = 'TerreniNotImplementedError';
  }
}
