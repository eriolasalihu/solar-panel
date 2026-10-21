import { apiClient } from '@/api/client';
import type {
  FieldApprovePayload,
  FieldReportPage,
  FieldReportPageQuery,
  FieldContractor,
  FieldContractorPayload,
  FieldMyProject,
  FieldOverview,
  FieldPhaseKey,
  FieldPhasePatch,
  FieldPhaseTemplate,
  FieldPlanPayload,
  FieldProcess,
  FieldProduct,
  FieldProjectDetail,
  FieldReport,
  FieldReportDraftPayload,
  FieldReportFilters,
  FieldReportSubmission,
  FieldTickPatch,
  FieldWeather,
  FieldWorker,
  FieldWorkerPayload,
  IFieldReportDraft,
  PinLoginPayload,
  PinLoginResponse,
  UploadProgress,
} from '@/interfaces';
import { toPercent } from './transfer';

// "Puna në terren" (nestjs-api's /field). Staff endpoints first, then the
// field worker's /field/my/*, then the PIN login and the live-events token.

// ---------- Template and overview ----------

/** The 10 phases with sub-phases, checks, report fields and risks. */
export async function getFieldProcess(): Promise<FieldProcess> {
  const { data } = await apiClient.get<FieldProcess | FieldPhaseTemplate[]>(
    '/field/process',
  );
  return Array.isArray(data) ? { phases: data } : data;
}

export async function getFieldOverview(): Promise<FieldOverview> {
  const { data } = await apiClient.get<FieldOverview>('/field/overview');
  return data;
}

/** The server sends `recentReports` and the plan's `contractor`. */
type FieldProjectDetailWire = Omit<FieldProjectDetail, 'reports'> & {
  reports?: FieldReport[];
  recentReports?: FieldReport[];
};

const toDetail = ({
  recentReports,
  reports,
  ...rest
}: FieldProjectDetailWire): FieldProjectDetail => ({
  ...rest,
  plan: rest.plan && {
    ...rest.plan,
    contractorId: rest.plan.contractorId ?? rest.plan.contractor?.id ?? null,
  },
  reports: reports ?? recentReports ?? [],
});

export async function getFieldProject(
  projectId: number,
): Promise<FieldProjectDetail> {
  const { data } = await apiClient.get<FieldProjectDetailWire>(
    `/field/projects/${projectId}`,
  );
  return toDetail(data);
}

/** The site's next 3 days; `mine` for the field worker's copy. */
export async function getFieldWeather(
  projectId: number,
  mine = false,
): Promise<FieldWeather> {
  const base = mine ? '/field/my/projects' : '/field/projects';
  const { data } = await apiClient.get<FieldWeather>(
    `${base}/${projectId}/weather`,
  );
  return data;
}

// ---------- Plan, phases, sub-phases, checks ----------

/**
 * A late project's first plan (it is at "Kyçja" or "Testimi"): `closeDone`
 * marks the field phases behind its stage done; false starts from phase 0.
 */
export async function startFieldPlan({
  projectId,
  closeDone,
}: {
  projectId: number;
  closeDone: boolean;
}): Promise<FieldProjectDetail> {
  const { data } = await apiClient.post<FieldProjectDetailWire>(
    `/field/projects/${projectId}/start`,
    { closeDone },
  );
  return toDetail(data);
}

export async function saveFieldPlan({
  projectId,
  ...payload
}: FieldPlanPayload & { projectId: number }): Promise<FieldProjectDetail> {
  const { data } = await apiClient.post<FieldProjectDetailWire>(
    `/field/projects/${projectId}/plan`,
    payload,
  );
  return toDetail(data);
}

export async function updateFieldPhase({
  projectId,
  phase,
  ...patch
}: FieldPhasePatch & {
  projectId: number;
  phase: FieldPhaseKey;
}): Promise<FieldProjectDetail> {
  const { data } = await apiClient.patch<FieldProjectDetailWire>(
    `/field/projects/${projectId}/phases/${phase}`,
    patch,
  );
  return toDetail(data);
}

export async function updateFieldSubphase({
  projectId,
  code,
  ...patch
}: FieldTickPatch & {
  projectId: number;
  code: string;
}): Promise<unknown> {
  const { data } = await apiClient.patch<unknown>(
    `/field/projects/${projectId}/subphases/${code}`,
    patch,
  );
  return data;
}

export async function updateFieldCheck({
  projectId,
  phase,
  index,
  ...patch
}: FieldTickPatch & {
  projectId: number;
  phase: FieldPhaseKey;
  index: number;
}): Promise<unknown> {
  const { data } = await apiClient.patch<unknown>(
    `/field/projects/${projectId}/checks/${phase}/${index}`,
    patch,
  );
  return data;
}

// ---------- Reports (staff) ----------

export async function getFieldReports(
  filters: FieldReportFilters = {},
): Promise<FieldReport[]> {
  const { data } = await apiClient.get<FieldReport[]>('/field/reports', {
    params: filters,
  });
  return data;
}

/** One project's reports, a page at a time, with a search. */
export async function getProjectFieldReports(
  projectId: number,
  query: FieldReportPageQuery,
  cursor: number | null,
): Promise<FieldReportPage> {
  const { data } = await apiClient.get<FieldReportPage>(
    `/field/projects/${projectId}/reports`,
    {
      params: {
        phase: query.phase,
        status: query.status,
        q: query.q || undefined,
        cursor: cursor ?? undefined,
        limit: 20,
      },
    },
  );
  return data;
}

export async function getFieldReportById(id: number): Promise<FieldReport> {
  const { data } = await apiClient.get<FieldReport>(`/field/reports/${id}`);
  return data;
}

export async function approveFieldReport({
  id,
  ...payload
}: FieldApprovePayload & { id: number }): Promise<FieldReport> {
  const { data } = await apiClient.post<FieldReport>(
    `/field/reports/${id}/approve`,
    payload,
  );
  return data;
}

export async function returnFieldReport({
  id,
  note,
}: {
  id: number;
  note: string;
}): Promise<FieldReport> {
  const { data } = await apiClient.post<FieldReport>(
    `/field/reports/${id}/return`,
    { note },
  );
  return data;
}

/**
 * Staff only: an APPROVED report goes back to RETURNED with `reason` as
 * the note, so its author can fix it and send it again.
 */
export async function reopenFieldReport({
  id,
  reason,
}: {
  id: number;
  reason: string;
}): Promise<FieldReport> {
  const { data } = await apiClient.post<FieldReport>(
    `/field/reports/${id}/reopen`,
    { reason },
  );
  return data;
}

/**
 * A daily report as multipart: the fields, JSON for zone / values /
 * needLines, photos with photoMeta (same order), problem photos with
 * problemPhotoMeta, files with fileMeta, and the voice message.
 */
function fieldReportFormData(report: FieldReportSubmission): FormData {
  const body = new FormData();
  body.append('projectId', String(report.projectId));
  body.append('phase', report.phase);
  if (report.date) body.append('date', report.date);
  body.append('zone', JSON.stringify(report.zone));
  body.append('workDone', report.workDone);
  body.append('values', JSON.stringify(report.values));
  if (report.problems) body.append('problems', report.problems);
  if (report.needs) body.append('needs', report.needs);
  if (report.needLines?.length) {
    body.append('needLines', JSON.stringify(report.needLines));
  }
  if (report.planTomorrow) body.append('planTomorrow', report.planTomorrow);

  const meta = (photos: FieldReportSubmission['photos']) =>
    JSON.stringify(
      photos.map(({ fieldKey, takenAt, lat, lng }) => ({
        fieldKey: fieldKey ?? null,
        takenAt: takenAt ?? null,
        lat: lat ?? null,
        lng: lng ?? null,
      })),
    );
  report.photos.forEach(({ file }) => body.append('photos', file, file.name));
  if (report.photos.length) body.append('photoMeta', meta(report.photos));
  report.problemPhotos.forEach(({ file }) =>
    body.append('problemPhotos', file, file.name),
  );
  if (report.problemPhotos.length) {
    body.append('problemPhotoMeta', meta(report.problemPhotos));
  }
  report.files.forEach(({ file }) => body.append('files', file, file.name));
  if (report.files.length) {
    body.append(
      'fileMeta',
      JSON.stringify(
        report.files.map(({ fieldKey }) => ({ fieldKey: fieldKey ?? null })),
      ),
    );
  }
  if (report.removeFileIds?.length) {
    body.append('removeFileIds', JSON.stringify(report.removeFileIds));
  }
  if (report.autoApprove !== undefined) {
    body.append('autoApprove', String(report.autoApprove));
  }
  if (report.voice) {
    body.append('voice', report.voice, report.voice.name);
    if (report.voiceSeconds != null) {
      body.append('voiceSeconds', String(report.voiceSeconds));
    }
  }
  return body;
}

/** Rroni reporting himself (POST /field/reports). */
export async function createStaffFieldReport(
  report: FieldReportSubmission,
  onProgress?: UploadProgress,
): Promise<FieldReport> {
  const { data } = await apiClient.post<FieldReport>(
    '/field/reports',
    fieldReportFormData(report),
    { onUploadProgress: toPercent(onProgress) },
  );
  return data;
}

// ---------- Workers and contractors (staff) ----------

export async function getFieldWorkers(): Promise<FieldWorker[]> {
  const { data } = await apiClient.get<FieldWorker[]>('/field/workers');
  return data;
}

export async function createFieldWorker(
  payload: FieldWorkerPayload,
): Promise<FieldWorker> {
  const { data } = await apiClient.post<FieldWorker>('/field/workers', payload);
  return data;
}

export async function updateFieldWorker({
  id,
  ...payload
}: FieldWorkerPayload & { id: number }): Promise<FieldWorker> {
  const { data } = await apiClient.patch<FieldWorker>(
    `/field/workers/${id}`,
    payload,
  );
  return data;
}

export async function resetFieldWorkerPin({
  id,
  pin,
}: {
  id: number;
  pin: string;
}): Promise<FieldWorker> {
  const { data } = await apiClient.post<FieldWorker>(
    `/field/workers/${id}/reset-pin`,
    { pin },
  );
  return data;
}

export async function getFieldContractors(): Promise<FieldContractor[]> {
  const { data } = await apiClient.get<FieldContractor[]>('/field/contractors');
  return data;
}

export async function createFieldContractor(
  payload: FieldContractorPayload,
): Promise<FieldContractor> {
  const { data } = await apiClient.post<FieldContractor>(
    '/field/contractors',
    payload,
  );
  return data;
}

// ---------- Field worker (/field/my/*) ----------

export async function getMyFieldProjects(): Promise<FieldMyProject[]> {
  const { data } = await apiClient.get<FieldMyProject[]>('/field/my/projects');
  return data;
}

/** The template for the worker (GET /field/my/process, same phases). */
export async function getMyFieldProcess(): Promise<FieldProcess> {
  const { data } = await apiClient.get<FieldProcess>('/field/my/process');
  return data;
}

/** The catalogue for "Çka nevojitet" (name, unit, photo). */
export async function getMyFieldProducts(): Promise<FieldProduct[]> {
  const { data } = await apiClient.get<FieldProduct[]>('/field/my/products');
  return data;
}

export async function getMyFieldReports(
  projectId?: number,
): Promise<FieldReport[]> {
  const { data } = await apiClient.get<FieldReport[]>('/field/my/reports', {
    params: projectId ? { projectId } : undefined,
  });
  return data;
}

export async function submitMyFieldReport(
  report: FieldReportSubmission,
  onProgress?: UploadProgress,
): Promise<FieldReport> {
  const { data } = await apiClient.post<FieldReport>(
    '/field/my/reports',
    fieldReportFormData(report),
    { onUploadProgress: toPercent(onProgress) },
  );
  return data;
}

/** Only SUBMITTED or RETURNED, own; RETURNED goes back to SUBMITTED. */
export async function updateMyFieldReport(
  { id, ...report }: FieldReportSubmission & { id: number },
  onProgress?: UploadProgress,
): Promise<FieldReport> {
  const { data } = await apiClient.patch<FieldReport>(
    `/field/my/reports/${id}`,
    fieldReportFormData(report),
    { onUploadProgress: toPercent(onProgress) },
  );
  return data;
}

// ---------- Server drafts (/field/my/drafts) ----------
// The text of a report being written, mirrored from the phone every few
// seconds (useFieldReportDraft). Staff may call these too (their own).

export async function getMyFieldDrafts(): Promise<IFieldReportDraft[]> {
  const { data } = await apiClient.get<IFieldReportDraft[]>('/field/my/drafts');
  return data;
}

export async function saveMyFieldDraft(
  payload: FieldReportDraftPayload,
): Promise<IFieldReportDraft> {
  const { data } = await apiClient.put<IFieldReportDraft>(
    '/field/my/drafts',
    payload,
  );
  return data;
}

export async function deleteMyFieldDraft(key: string): Promise<void> {
  await apiClient.delete(`/field/my/drafts/${encodeURIComponent(key)}`);
}

// ---------- Login and live events ----------

/** The contractor's login: phone + PIN. */
export async function pinLogin(
  payload: PinLoginPayload,
): Promise<PinLoginResponse> {
  const { data } = await apiClient.post<PinLoginResponse>(
    '/auth/pin-login',
    payload,
  );
  return data;
}

/** A 60-second token for GET /field/events?token= (EventSource can't send headers). */
export async function getFieldStreamToken(): Promise<string> {
  const { data } = await apiClient.post<{ token: string } | string>(
    '/field/events/token',
  );
  return typeof data === 'string' ? data : data.token;
}
