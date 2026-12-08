import { apiClient } from '@/api/client';

import type {
  LeavePayload,
  AbsenceInput,
  LeavePreview,
  HolidayList,
  EntitlementInput,
  AwayPerson,
  ProfileDecisions,
} from './leaveTypes';
import type {
  PayPayload,
  SalaryInput,
  BonusInput,
  PayDetailsInput,
  CertificateInput,
} from './payTypes';
import type {
  EmployeeDocKind,
  AbsenceState,
  ProfileMe,
  ProfilePayload,
  ProfilePerson,
  ProfileSummary,
  AuditRow,
  HeaderInput,
  PersonalInput,
  EducationInput,
  ContractInput,
} from './profileTypes';

// Profili i punonjësit (docs/profili/PROFILI-SPEC.md), phases 1–3. Every route
// but /me answers 404 while the server's EMPLOYEE_PROFILE is off. The
// server cuts each payload to what the viewer may see (spec 9): a part
// that is missing here is a part this login may not see.

export type * from './leaveTypes';
export type * from './payTypes';
export type * from './profileTypes';

const base = '/employee-profile';
const get = async <T>(url: string) =>
  (await apiClient.get<T>(`${base}${url}`)).data;
const post = async <T>(url: string, body?: unknown) =>
  (await apiClient.post<T>(`${base}${url}`, body)).data;
const put = async <T>(url: string, body?: unknown) =>
  (await apiClient.put<T>(`${base}${url}`, body)).data;
const patch = async <T>(url: string, body?: unknown) =>
  (await apiClient.patch<T>(`${base}${url}`, body)).data;

/** multipart: the fields (empty ones left out) and an optional file. */
const formOf = (fields: object, file?: File | null) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null && value !== '') {
      form.append(key, String(value));
    }
  }
  if (file) form.append('file', file);
  return form;
};

export const employeeProfileApi = {
  me: () => get<ProfileMe>('/me'),
  people: () => get<ProfilePerson[]>('/people'),
  summaries: () => get<ProfileSummary[]>('/summaries'),
  profile: (id: number) => get<ProfilePayload>(`/${id}`),
  audit: (id: number) => get<AuditRow[]>(`/${id}/audit`),

  updateHeader: (id: number, input: HeaderInput) =>
    patch<unknown>(`/${id}`, input),
  leave: (id: number, input: { leftOn: string; note?: string }) =>
    post<unknown>(`/${id}/larguar`, input),
  rejoin: (id: number) => post<unknown>(`/${id}/aktiv`),
  updatePersonal: (id: number, input: PersonalInput) =>
    put<unknown>(`/${id}/personal`, input),
  addEducation: (id: number, input: EducationInput) =>
    post<unknown>(`/${id}/education`, input),
  cancelEducation: (educationId: number, note: string) =>
    post<unknown>(`/education/${educationId}/cancel`, { note }),
  addContract: (id: number, input: ContractInput, file: File | null) =>
    post<unknown>(`/${id}/contracts`, formOf(input, file)),
  cancelContract: (contractId: number, note: string) =>
    post<unknown>(`/contracts/${contractId}/cancel`, { note }),
  updateDuties: (id: number, lines: string[]) =>
    put<unknown>(`/${id}/duties`, { lines }),
  uploadDocument: (
    id: number,
    input: { kind: EmployeeDocKind; note?: string },
    file: File,
  ) => post<unknown>(`/${id}/documents`, formOf(input, file)),
  cancelDocument: (documentId: number, note: string) =>
    post<unknown>(`/documents/${documentId}/cancel`, { note }),

  leaveTab: (id: number, year?: number) =>
    get<LeavePayload>(`/${id}/leave${year ? `?year=${year}` : ''}`),
  preview: (id: number, input: AbsenceInput) =>
    post<LeavePreview>(`/${id}/leave/preview`, {
      kind: input.kind,
      lejeReason: input.lejeReason ?? null,
      fromOn: input.fromOn,
      toOn: input.toOn,
      excludedDates: input.excludedDates ?? [],
    }),
  addAbsence: (id: number, input: AbsenceInput, file: File | null) =>
    post<{ id: number; state: AbsenceState }>(
      `/${id}/absences`,
      formOf({ ...input, excludedDates: input.excludedDates?.join(',') }, file),
    ),
  approveAbsence: (absenceId: number, note?: string) =>
    post<unknown>(`/absences/${absenceId}/approve`, { note }),
  refuseAbsence: (absenceId: number, note?: string) =>
    post<unknown>(`/absences/${absenceId}/refuse`, { note }),
  cancelAbsence: (absenceId: number, note: string) =>
    post<unknown>(`/absences/${absenceId}/cancel`, { note }),
  addPaper: (absenceId: number, file: File) =>
    post<unknown>(`/absences/${absenceId}/paper`, formOf({}, file)),
  setEntitlement: (id: number, input: EntitlementInput) =>
    put<unknown>(`/${id}/leave/entitlement`, input),
  holidays: (year: number) => get<HolidayList>(`/holidays?year=${year}`),
  addHoliday: (input: { onDate: string; name: string }) =>
    post<unknown>('/holidays', input),
  cancelHoliday: (holidayId: number) =>
    post<unknown>(`/holidays/${holidayId}/cancel`),
  confirmHolidays: (year: number) =>
    post<unknown>('/holidays/confirm', { year }),
  away: (from: string, to: string = from) =>
    get<AwayPerson[]>(`/leave/away?from=${from}&to=${to}`),
  decisions: () => get<ProfileDecisions>('/leave/decisions'),

  pay: (id: number, show: boolean) =>
    get<PayPayload>(`/${id}/pay${show ? '?show=1' : ''}`),
  addSalary: (id: number, input: SalaryInput, file: File | null) =>
    post<unknown>(`/${id}/salaries`, formOf(input, file)),
  cancelSalary: (salaryId: number, note: string) =>
    post<unknown>(`/salaries/${salaryId}/cancel`, { note }),
  addBonus: (id: number, input: BonusInput) =>
    post<unknown>(`/${id}/bonuses`, input),
  cancelBonus: (bonusId: number, note: string) =>
    post<unknown>(`/bonuses/${bonusId}/cancel`, { note }),
  updatePayDetails: (id: number, input: PayDetailsInput) =>
    put<unknown>(`/${id}/pay/details`, input),
  addCertificate: (id: number, input: CertificateInput, file: File | null) =>
    post<unknown>(`/${id}/certificates`, formOf(input, file)),
  confirmCertificate: (certificateId: number) =>
    post<unknown>(`/certificates/${certificateId}/confirm`),
  cancelCertificate: (certificateId: number, note: string) =>
    post<unknown>(`/certificates/${certificateId}/cancel`, { note }),
};
