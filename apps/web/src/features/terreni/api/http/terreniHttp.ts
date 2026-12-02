import { apiClient } from '@/api/client';
import { getFile, saveFile } from '@/api/services/transfer';
import { ENV_VARIABLES } from '@/config';
import type {
  ArchiveDay,
  ArchiveMonth,
  ArchiveSearch,
  FormUnits,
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
  ReportSheet,
  ReportView,
  ResolveProblemInput,
  ReviewInput,
  ReviewQueue,
  ReviewResult,
  SetBlocksInput,
  SetOptionInput,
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
import type { PhotoMeta, TerreniApi } from '@/features/terreni/api';

// The NestJS API (/terreni, docs/terreni-toke/api.md) through the app's
// axios client: the login token, the undo capture and the 401 handling
// come with it. Every method maps to exactly one endpoint; until the
// backend stream builds a body the server answers 501 with an Albanian
// message, which getApiErrorMessage() shows as it is.

const get = async <T>(url: string, params?: Record<string, unknown>) =>
  (await apiClient.get<T>(url, { params })).data;
const post = async <T>(url: string, body?: unknown) =>
  (await apiClient.post<T>(url, body)).data;
const put = async <T>(url: string, body?: unknown) =>
  (await apiClient.put<T>(url, body)).data;
const patch = async <T>(url: string, body?: unknown) =>
  (await apiClient.patch<T>(url, body)).data;

const photoForm = (file: Blob, meta?: PhotoMeta) => {
  const form = new FormData();
  form.append('photo', file, 'foto.jpg');
  if (meta?.takenAt) form.append('takenAt', meta.takenAt);
  if (meta?.caption) form.append('caption', meta.caption);
  return form;
};

const project = (projectId: number) => `/terreni/projects/${projectId}`;

export const terreniHttp: TerreniApi = {
  me: () => get<TerreniMe>('/terreni/me'),
  template: (code) =>
    get<TemplateView>(
      code ? `/terreni/template?code=${code}` : '/terreni/template',
    ),
  decideCheck: (checkId, input: DecideCheckInput) =>
    post<TemplateCheckView>(
      `/terreni/template/checks/${checkId}/decide`,
      input,
    ),

  listProjects: () => get<ProjectList>('/terreni/projects'),
  reviewQueue: () => get<ReviewQueue>('/terreni/review-queue'),

  project: (projectId) => get<ProjectDetail>(project(projectId)),
  harta: (projectId) => get<HartaView>(`${project(projectId)}/harta`),
  instantiate: (projectId, input: InstantiateInput) =>
    post<ProjectDetail>(`${project(projectId)}/blueprint`, input),
  setOption: (projectId, key, value) =>
    patch<ProjectDetail>(`${project(projectId)}/options/${key}`, {
      value,
    } satisfies SetOptionInput),
  setQuantities: (projectId, input: SetQuantitiesInput) =>
    put<ProjectDetail>(`${project(projectId)}/quantities`, input),
  setBlocks: (projectId, input: SetBlocksInput) =>
    put<HartaView>(`${project(projectId)}/blocks`, input),
  setPlan: (projectId, input: PlanInput) =>
    patch<ProjectDetail>(`${project(projectId)}/plan`, input),
  setMountType: (projectId, input: MountTypeInput) =>
    patch<ProjectDetail>(`${project(projectId)}/mount-type`, input),
  setPermitStep: (projectId, code, input: PermitStepInput) =>
    patch<ProjectDetail>(`${project(projectId)}/permit/${code}`, input),

  setPhaseStatus: (projectId, code, input: PhaseStatusInput) =>
    patch<PhaseView>(`${project(projectId)}/phases/${code}/status`, input),
  patchPhase: (projectId, code, input: PhasePatchInput) =>
    patch<PhaseView>(`${project(projectId)}/phases/${code}`, input),
  setStepDone: (projectId, code, input: StepDoneInput) =>
    patch<StepView>(`${project(projectId)}/steps/${code}/done`, input),
  setStepTitle: (projectId, code, input: StepTitleInput) =>
    patch<StepView>(`${project(projectId)}/steps/${code}/title`, input),
  setCheck: (checkId, input: CheckInput) =>
    patch<CheckView>(`/terreni/checks/${checkId}`, input),

  problems: (projectId, status?: ProblemStatusCode) =>
    get<ProblemView[]>(`${project(projectId)}/problems`, { status }),
  openProblem: (projectId, input: OpenProblemInput) =>
    post<ProblemView>(`${project(projectId)}/problems`, input),
  resolveProblem: (problemId, input: ResolveProblemInput) =>
    post<ProblemView>(`/terreni/problems/${problemId}/resolve`, input),
  members: (projectId) => get<MemberView[]>(`${project(projectId)}/members`),
  setMembers: (projectId, input: MembersInput) =>
    put<MemberView[]>(`${project(projectId)}/members`, input),
  audit: (projectId, cursor, limit) =>
    get<AuditPage>(`${project(projectId)}/audit`, { cursor, limit }),

  reports: (projectId, query?: ReportsQuery) =>
    get<ReportPage>(`${project(projectId)}/reports`, { ...query }),
  report: (reportId) => get<ReportView>(`/terreni/reports/${reportId}`),
  reportSheet: (reportId) =>
    get<ReportSheet>(`/terreni/reports/${reportId}/sheet`),
  openReport: (reportId) =>
    post<{ ok: boolean }>(`/terreni/reports/${reportId}/open`, {}),
  archiveDay: (date) => get<ArchiveDay>('/terreni/archive/day', { date }),
  archiveMonth: (month) =>
    get<ArchiveMonth>('/terreni/archive/month', { month }),
  archiveSearch: (q) => get<ArchiveSearch>('/terreni/archive/search', { q }),
  downloadReportPdf: async (reportId) => {
    const { blob, fileName } = await getFile(
      `/terreni/reports/${reportId}/pdf`,
      'raporti.pdf',
    );
    return saveFile(blob, fileName);
  },
  downloadArchiveDayPdf: async (date) => {
    const { blob, fileName } = await getFile(
      '/terreni/archive/day/pdf',
      `raportet-${date}.pdf`,
      { date },
    );
    return saveFile(blob, fileName);
  },
  formUnits: (projectId) => get<FormUnits>(`${project(projectId)}/form-units`),
  submitReport: (projectId, input: SubmitReportInput) =>
    post<SubmitReportResult>(`${project(projectId)}/reports`, input),
  checkReport: (projectId, input: SubmitReportInput) =>
    post<CheckReportResult>(`${project(projectId)}/reports/check`, input),
  uploadPhoto: (reportId, clientPhotoId, file, meta) =>
    put<PhotoUploadResult>(
      `/terreni/reports/${reportId}/photos/${encodeURIComponent(clientPhotoId)}`,
      photoForm(file, meta),
    ),
  review: (reportId, input: ReviewInput) =>
    post<ReviewResult>(`/terreni/reports/${reportId}/review`, input),

  eventsToken: () => post<StreamToken>('/terreni/events/token'),
  eventsUrl: (token) =>
    `${ENV_VARIABLES.API_BASE_URL}/terreni/events?token=${encodeURIComponent(token)}`,

  myContext: () => get<ReporterContext>('/terreni/my/context'),
  myProject: () => get<ProjectDetail>('/terreni/my/project'),
  myReports: (limit) => get<ReportView[]>('/terreni/my/reports', { limit }),
  myReport: (reportId) => get<ReportView>(`/terreni/my/reports/${reportId}`),
  submitMyReport: (input: SubmitReportInput) =>
    post<SubmitReportResult>('/terreni/my/reports', input),
  checkMyReport: (input: SubmitReportInput) =>
    post<CheckReportResult>('/terreni/my/reports/check', input),
  uploadMyPhoto: (reportId, clientPhotoId, file, meta) =>
    put<PhotoUploadResult>(
      `/terreni/my/reports/${reportId}/photos/${encodeURIComponent(clientPhotoId)}`,
      photoForm(file, meta),
    ),
};
