import { apiClient } from '@/api/client';
import type {
  AgendaItemPayload,
  CalcSettingsPayload,
  EngineerNotePayload,
  FieldReportPayload,
  IAgendaItem,
  ICalcSettings,
  IDownloadedFile,
  IEngineerNote,
  IEngineerProject,
  IEngineerStock,
  IEngineerToday,
  IMaterialRequest,
  ISolarCalculation,
  ISolarCatalog,
  MaterialRequestPayload,
  SolarCalculationPayload,
  TaskUpdatePayload,
  UploadProgress,
} from '@/interfaces';
import { getFile, toPercent } from './transfer';

// The engineer workspace's API (nestjs-api's /engineer). The server works
// out the 7 phases, the status and the agenda from the projects module.

// ---------- Reads ----------

export async function getEngineerToday(): Promise<IEngineerToday> {
  const { data } = await apiClient.get<IEngineerToday>('/engineer/today');
  return data;
}

export async function getEngineerProjects(): Promise<IEngineerProject[]> {
  const { data } =
    await apiClient.get<IEngineerProject[]>('/engineer/projects');
  return data;
}

export async function getEngineerProject(
  id: number,
): Promise<IEngineerProject> {
  const { data } = await apiClient.get<IEngineerProject>(
    `/engineer/projects/${id}`,
  );
  return data;
}

/** Stock items with their reservations, and the engineer's requests. */
export async function getEngineerStock(): Promise<IEngineerStock> {
  const { data } = await apiClient.get<IEngineerStock>('/engineer/stock');
  return data;
}

/** The panels and inverters the calculator can pick, with free stock. */
export async function getSolarCatalog(): Promise<ISolarCatalog> {
  const { data } = await apiClient.get<ISolarCatalog>('/engineer/catalog');
  return data;
}

export async function getCalcSettings(): Promise<ICalcSettings> {
  const { data } = await apiClient.get<ICalcSettings>('/engineer/settings');
  return data;
}

/** A project's latest 20 calculations, newest first. */
export async function getCalculations(
  projectId: number,
): Promise<ISolarCalculation[]> {
  const { data } = await apiClient.get<ISolarCalculation[]>(
    '/engineer/calculations',
    { params: { projectId } },
  );
  return data;
}

/** The offer PDF of a saved calculation. */
export const downloadOffer = (
  calculationId: number,
): Promise<IDownloadedFile> =>
  getFile(
    `/engineer/calculations/${calculationId}/offer.pdf`,
    `oferta-${calculationId}.pdf`,
  );

// ---------- Writes ----------

export async function updateEngineerTask({
  projectId,
  taskId,
  ...change
}: TaskUpdatePayload): Promise<IEngineerProject> {
  const { data } = await apiClient.patch<IEngineerProject>(
    `/engineer/projects/${projectId}/tasks/${taskId}`,
    change,
  );
  return data;
}

export async function advanceEngineerPhase(
  projectId: number,
): Promise<IEngineerProject> {
  const { data } = await apiClient.post<IEngineerProject>(
    `/engineer/projects/${projectId}/advance`,
  );
  return data;
}

/** Multipart: the note, the photos and the voice message, with progress. */
export async function createFieldReport(
  { projectId, note, photos, voice, voiceSeconds }: FieldReportPayload,
  onProgress?: UploadProgress,
): Promise<IEngineerProject> {
  const body = new FormData();
  body.append('note', note);
  photos.forEach((photo) => body.append('photos', photo, photo.name));
  if (voice) {
    body.append('voice', voice, voice.name);
    body.append('voiceSeconds', String(voiceSeconds));
  }
  const { data } = await apiClient.post<IEngineerProject>(
    `/engineer/projects/${projectId}/reports`,
    body,
    { onUploadProgress: toPercent(onProgress) },
  );
  return data;
}

export async function requestMaterial(
  payload: MaterialRequestPayload,
): Promise<IMaterialRequest[]> {
  const { data } = await apiClient.post<IMaterialRequest[]>(
    '/engineer/stock/requests',
    payload,
  );
  return data;
}

/** The approved material has left the warehouse (an OUT movement). */
export async function confirmMaterialPickup(
  requestId: number,
): Promise<IMaterialRequest> {
  const { data } = await apiClient.post<IMaterialRequest>(
    `/engineer/stock/requests/${requestId}/pickup`,
  );
  return data;
}

export async function createAgendaItem(
  payload: AgendaItemPayload,
): Promise<IAgendaItem> {
  const { data } = await apiClient.post<IAgendaItem>(
    '/engineer/agenda',
    payload,
  );
  return data;
}

export async function saveCalcSettings(
  payload: CalcSettingsPayload,
): Promise<ICalcSettings> {
  const { data } = await apiClient.put<ICalcSettings>(
    '/engineer/settings',
    payload,
  );
  return data;
}

/** Saves a calculation; the server recomputes the result itself. */
export async function saveCalculation(
  payload: SolarCalculationPayload,
): Promise<ISolarCalculation> {
  const { data } = await apiClient.post<ISolarCalculation>(
    '/engineer/calculations',
    payload,
  );
  return data;
}

/** Requests the calculation's panels, inverter, cable and mounting. */
export async function reserveFromCalculation(
  calculationId: number,
): Promise<IMaterialRequest[]> {
  const { data } = await apiClient.post<IMaterialRequest[]>(
    `/engineer/calculations/${calculationId}/reserve`,
  );
  return data;
}

// ---------- Notebook ("Shënime") ----------

/** The writer's own notes, pinned first; `q` searches title, text, project. */
export async function getEngineerNotes(q?: string): Promise<IEngineerNote[]> {
  const { data } = await apiClient.get<IEngineerNote[]>('/engineer/notes', {
    params: q ? { q } : undefined,
  });
  return data;
}

/** With photos the note goes as multipart/form-data, else as JSON. */
export async function createEngineerNote({
  photos = [],
  ...fields
}: EngineerNotePayload): Promise<IEngineerNote> {
  let body: EngineerNotePayload | FormData = fields;
  if (photos.length > 0) {
    const form = new FormData();
    Object.entries(fields).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        form.append(key, String(value));
      }
    });
    photos.forEach((photo) => form.append('photos', photo, photo.name));
    body = form;
  }
  const { data } = await apiClient.post<IEngineerNote>('/engineer/notes', body);
  return data;
}

export async function updateEngineerNote({
  id,
  ...payload
}: EngineerNotePayload & { id: number }): Promise<IEngineerNote> {
  const { data } = await apiClient.patch<IEngineerNote>(
    `/engineer/notes/${id}`,
    payload,
  );
  return data;
}

export async function deleteEngineerNote(id: number): Promise<void> {
  await apiClient.delete(`/engineer/notes/${id}`);
}

export async function addEngineerNotePhotos({
  id,
  photos,
}: {
  id: number;
  photos: File[];
}): Promise<IEngineerNote> {
  const form = new FormData();
  photos.forEach((photo) => form.append('photos', photo, photo.name));
  const { data } = await apiClient.post<IEngineerNote>(
    `/engineer/notes/${id}/photos`,
    form,
  );
  return data;
}

export async function deleteEngineerNotePhoto({
  id,
  photoId,
}: {
  id: number;
  photoId: number;
}): Promise<IEngineerNote> {
  const { data } = await apiClient.delete<IEngineerNote>(
    `/engineer/notes/${id}/photos/${photoId}`,
  );
  return data;
}
