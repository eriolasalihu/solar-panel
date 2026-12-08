import { useQuery } from '@tanstack/react-query';
import {
  employeeProfileApi,
  type ContractInput,
  type EducationInput,
  type EmployeeDocKind,
  type HeaderInput,
  type PersonalInput,
  type ProfileMe,
} from '../api/employeeProfile';
import { k, useWrite } from './keys';

const OFF: ProfileMe = { enabled: false, employeeId: null, isOwner: false };

/**
 * Whether the profile is on (the server's EMPLOYEE_PROFILE) and the own
 * person's id; once per session. Any error counts as off, so Struktura
 * stays exactly as it was.
 */
export function useEmployeeProfileMe(enabled = true) {
  const query = useQuery({
    queryKey: k('me'),
    queryFn: employeeProfileApi.me,
    staleTime: Infinity,
    retry: 1,
    enabled,
  });
  const me = query.data ?? OFF;
  return { ...query, me, on: me.enabled };
}

export const useEmployeeProfile = (id: number, enabled = true) =>
  useQuery({
    queryKey: k('profile', id),
    queryFn: () => employeeProfileApi.profile(id),
    enabled: enabled && Number.isInteger(id) && id > 0,
    retry: false,
  });

export const useProfilePeople = (enabled = true) =>
  useQuery({
    queryKey: k('people'),
    queryFn: employeeProfileApi.people,
    enabled,
  });

export const useProfileSummaries = (enabled = true) =>
  useQuery({
    queryKey: k('summaries'),
    queryFn: employeeProfileApi.summaries,
    enabled,
  });

export const useProfileAudit = (id: number, enabled = true) =>
  useQuery({
    queryKey: k('audit', id),
    queryFn: () => employeeProfileApi.audit(id),
    enabled,
  });

export const useUpdateHeader = (id: number) =>
  useWrite(
    (input: HeaderInput) => employeeProfileApi.updateHeader(id, input),
    'Profili u ruajt.',
  );

export const useLeaveCompany = (id: number) =>
  useWrite(
    (input: { leftOn: string; note?: string }) =>
      employeeProfileApi.leave(id, input),
    'U shënua si i larguar. Profili mbetet.',
  );

export const useRejoin = (id: number) =>
  useWrite(() => employeeProfileApi.rejoin(id), 'U kthye në Aktiv.');

export const useUpdatePersonal = (id: number) =>
  useWrite(
    (input: PersonalInput) => employeeProfileApi.updatePersonal(id, input),
    'Të dhënat u ruajtën.',
  );

export const useAddEducation = (id: number) =>
  useWrite(
    (input: EducationInput) => employeeProfileApi.addEducation(id, input),
    'Arsimi u shtua.',
  );

export const useCancelEducation = () =>
  useWrite(
    (v: { id: number; note: string }) =>
      employeeProfileApi.cancelEducation(v.id, v.note),
    'Rreshti u anulua.',
  );

export const useAddContract = (id: number) =>
  useWrite(
    (v: { input: ContractInput; file: File | null }) =>
      employeeProfileApi.addContract(id, v.input, v.file),
    'Kontrata u ruajt.',
  );

export const useCancelContract = () =>
  useWrite(
    (v: { id: number; note: string }) =>
      employeeProfileApi.cancelContract(v.id, v.note),
    'Kontrata u anulua.',
  );

export const useUpdateDuties = (id: number) =>
  useWrite(
    (lines: string[]) => employeeProfileApi.updateDuties(id, lines),
    'Përgjegjësitë u ruajtën.',
  );

export const useUploadDocument = (id: number) =>
  useWrite(
    (v: { kind: EmployeeDocKind; note?: string; file: File }) =>
      employeeProfileApi.uploadDocument(
        id,
        { kind: v.kind, note: v.note },
        v.file,
      ),
    'Dokumenti u ngarkua.',
  );

export const useCancelDocument = () =>
  useWrite(
    (v: { id: number; note: string }) =>
      employeeProfileApi.cancelDocument(v.id, v.note),
    'Dokumenti u anulua.',
  );
