import { useQuery } from '@tanstack/react-query';
import {
  employeeProfileApi,
  type AbsenceInput,
  type EntitlementInput,
} from '../api/employeeProfile';
import { k, useWrite } from './keys';

/** The Pushimet tab of one person, for a year. */
export const useLeave = (id: number, year?: number, enabled = true) =>
  useQuery({
    queryKey: k('leave', id, year ?? 'now'),
    queryFn: () => employeeProfileApi.leaveTab(id, year),
    enabled: enabled && id > 0,
    retry: false,
  });

/** The chips and the result lines while the dialog is filled (6.4). */
export const useLeavePreview = (
  id: number,
  input: AbsenceInput | null,
  enabled = true,
) =>
  useQuery({
    queryKey: k('preview', id, input),
    queryFn: () => employeeProfileApi.preview(id, input!),
    enabled: enabled && Boolean(input),
    retry: false,
    placeholderData: (previous) => previous,
  });

export const useHolidays = (year: number, enabled = true) =>
  useQuery({
    queryKey: k('holidays', year),
    queryFn: () => employeeProfileApi.holidays(year),
    enabled,
  });

/** Who is away on some days (Sot, the Jep detyrë warning). */
export const useAway = (from: string | null, to?: string, enabled = true) =>
  useQuery({
    queryKey: k('away', from, to ?? from),
    queryFn: () => employeeProfileApi.away(from!, to ?? from!),
    enabled: enabled && Boolean(from),
    retry: false,
  });

/** Pasqyra "Kërkon vendimin tënd" (owners). */
export const useProfileDecisions = (enabled = true) =>
  useQuery({
    queryKey: k('decisions'),
    queryFn: employeeProfileApi.decisions,
    enabled,
    retry: false,
  });

export const useAddAbsence = (id: number, message: string) =>
  useWrite(
    (v: { input: AbsenceInput; file: File | null }) =>
      employeeProfileApi.addAbsence(id, v.input, v.file),
    message,
  );

export const useDecideAbsence = () =>
  useWrite(
    (v: { id: number; approve: boolean; note?: string }) =>
      v.approve
        ? employeeProfileApi.approveAbsence(v.id, v.note)
        : employeeProfileApi.refuseAbsence(v.id, v.note),
    'Vendimi u ruajt. Punonjësi u njoftua.',
  );

export const useCancelAbsence = () =>
  useWrite(
    (v: { id: number; note: string }) =>
      employeeProfileApi.cancelAbsence(v.id, v.note),
    'Mungesa u anulua.',
  );

export const useAddPaper = () =>
  useWrite(
    (v: { id: number; file: File }) =>
      employeeProfileApi.addPaper(v.id, v.file),
    'Raporti i mjekut u ngarkua.',
  );

export const useSetEntitlement = (id: number) =>
  useWrite(
    (input: EntitlementInput) => employeeProfileApi.setEntitlement(id, input),
    'Ditët e pushimit u ruajtën.',
  );

export const useAddHoliday = () =>
  useWrite(
    (input: { onDate: string; name: string }) =>
      employeeProfileApi.addHoliday(input),
    'Festa u shtua.',
  );

export const useCancelHoliday = () =>
  useWrite(
    (holidayId: number) => employeeProfileApi.cancelHoliday(holidayId),
    'Festa u hoq nga lista.',
  );

export const useConfirmHolidays = () =>
  useWrite(
    (year: number) => employeeProfileApi.confirmHolidays(year),
    'Lista e festave u konfirmua.',
  );
