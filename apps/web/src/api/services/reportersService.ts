import { apiClient } from '@/api/client';
import type {
  PinLoginPayload,
  PinLoginResponse,
  ReporterInput,
  ReporterPatchInput,
  ReporterView,
} from '@/interfaces';

// The field reporters' logins (User.kind FIELD_WORKER, phone + PIN),
// managed on "Përdoruesit" through Terreni (docs/terreni-toke/api.md §5:
// GET/POST/PATCH /terreni/reporters), and the PIN login itself.

export async function getReporters(): Promise<ReporterView[]> {
  const { data } = await apiClient.get<ReporterView[]>('/terreni/reporters');
  return data;
}

export async function createReporter(
  payload: ReporterInput,
): Promise<ReporterView> {
  const { data } = await apiClient.post<ReporterView>(
    '/terreni/reporters',
    payload,
  );
  return data;
}

/** Only what changes; a new `pin` also lifts a lockout. */
export async function updateReporter({
  id,
  ...payload
}: ReporterPatchInput & { id: number }): Promise<ReporterView> {
  const { data } = await apiClient.patch<ReporterView>(
    `/terreni/reporters/${id}`,
    payload,
  );
  return data;
}

/** The reporter's login: phone + PIN. */
export async function pinLogin(
  payload: PinLoginPayload,
): Promise<PinLoginResponse> {
  const { data } = await apiClient.post<PinLoginResponse>(
    '/auth/pin-login',
    payload,
  );
  return data;
}
