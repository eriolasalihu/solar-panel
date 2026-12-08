import { useQuery } from '@tanstack/react-query';
import { useApiMutation } from '@/api/queries/useApiMutation';
import {
  employeeProfileApi,
  type BonusInput,
  type CertificateInput,
  type PayDetailsInput,
  type SalaryInput,
} from '../api/employeeProfile';
import { k, AFFECTED, useWrite } from './keys';

/** Paga dhe bonuset without any amount (rule A-4). */
export const usePay = (id: number, enabled = true) =>
  useQuery({
    queryKey: k('pay', id),
    queryFn: () => employeeProfileApi.pay(id, false),
    enabled: enabled && id > 0,
    retry: false,
  });

/**
 * The amounts, fetched only after "Shfaq" and forgotten as soon as the
 * tab is left: nothing stays in the cache (rule A-4).
 */
export const usePayAmounts = (id: number, shown: boolean) =>
  useQuery({
    queryKey: k('pay-shown', id),
    queryFn: () => employeeProfileApi.pay(id, true),
    enabled: shown && id > 0,
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });

// A salary change also changes Financa → Pagat.
const usePayWrite = <V>(fn: (v: V) => Promise<unknown>, message: string) =>
  useApiMutation({
    mutationFn: fn,
    invalidate: [...AFFECTED, ['finance', 'salaries']],
    successMessage: message,
    offerUndo: false,
  });

export const useAddSalary = (id: number) =>
  usePayWrite(
    (v: { input: SalaryInput; file: File | null }) =>
      employeeProfileApi.addSalary(id, v.input, v.file),
    'Ndryshimi i pagës u ruajt.',
  );

export const useCancelSalary = () =>
  usePayWrite(
    (v: { id: number; note: string }) =>
      employeeProfileApi.cancelSalary(v.id, v.note),
    'Ndryshimi i pagës u anulua.',
  );

export const useAddBonus = (id: number) =>
  useWrite(
    (input: BonusInput) => employeeProfileApi.addBonus(id, input),
    'Bonusi u shtua.',
  );

export const useCancelBonus = () =>
  useWrite(
    (v: { id: number; note: string }) =>
      employeeProfileApi.cancelBonus(v.id, v.note),
    'Bonusi u anulua.',
  );

export const useUpdatePayDetails = (id: number) =>
  useWrite(
    (input: PayDetailsInput) => employeeProfileApi.updatePayDetails(id, input),
    'Mënyra e pagesës u ruajt.',
  );

export const useAddCertificate = (id: number) =>
  useWrite(
    (v: { input: CertificateInput; file: File | null }) =>
      employeeProfileApi.addCertificate(id, v.input, v.file),
    'Certifikata u shtua.',
  );

export const useConfirmCertificate = () =>
  useWrite(
    (certificateId: number) =>
      employeeProfileApi.confirmCertificate(certificateId),
    'Certifikata u konfirmua.',
  );

export const useCancelCertificate = () =>
  useWrite(
    (v: { id: number; note: string }) =>
      employeeProfileApi.cancelCertificate(v.id, v.note),
    'Certifikata u anulua.',
  );
