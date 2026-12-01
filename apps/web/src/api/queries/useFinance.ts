import { skipToken, useQuery } from '@tanstack/react-query';
import {
  attachFinanceCostFile,
  createFinanceCost,
  deleteFinanceCost,
  deleteSalaryPayment,
  getFinanceCosts,
  getSalaryMonth,
  paySalary,
  removeFinanceCostFile,
  setEmployeeSalary,
  updateFinanceCost,
  getProjectFinance,
} from '@/api/services';
import type { FinanceCostKind, FinanceCostPayload } from '@/interfaces';
import { useApiMutation } from './useApiMutation';

// Summary, invoice list and a project's invoices all live under 'finance',
// so one invalidation refreshes every money figure on screen.
const AFFECTED = [['finance']] as const;

export const useProjectFinance = (projectId: number | null) =>
  useQuery({
    queryKey: ['finance', 'project', projectId],
    queryFn:
      projectId === null ? skipToken : () => getProjectFinance(projectId),
  });

// ---------- Finance office: bills received, expenses, salaries ----------

export const useFinanceCosts = (kind: FinanceCostKind) =>
  useQuery({
    queryKey: ['finance', 'costs', kind],
    queryFn: () => getFinanceCosts(kind),
  });

/** Creates the cost, then keeps its paper on it when one was chosen. */
export const useCreateFinanceCost = () =>
  useApiMutation({
    mutationFn: async ({
      payload,
      file,
    }: {
      payload: FinanceCostPayload;
      file: File | null;
    }) => {
      const cost = await createFinanceCost(payload);
      return file ? attachFinanceCostFile(cost.id, file) : cost;
    },
    invalidate: AFFECTED,
    successMessage: 'U ruajt',
  });

export const useUpdateFinanceCost = () =>
  useApiMutation({
    mutationFn: async ({
      id,
      payload,
      file,
    }: {
      id: number;
      payload: Partial<Omit<FinanceCostPayload, 'kind'>>;
      /** A new paper; undefined leaves the one there. */
      file?: File | null;
    }) => {
      const cost = await updateFinanceCost(id, payload);
      return file ? attachFinanceCostFile(id, file) : cost;
    },
    invalidate: AFFECTED,
    successMessage: 'U ndryshua',
  });

export const useDeleteFinanceCost = () =>
  useApiMutation({
    mutationFn: deleteFinanceCost,
    invalidate: AFFECTED,
    successMessage: 'U fshi',
  });

export const useRemoveFinanceCostFile = () =>
  useApiMutation({
    mutationFn: removeFinanceCostFile,
    invalidate: AFFECTED,
    successMessage: 'Dokumenti u hoq',
  });

export const useSalaryMonth = (month: string) =>
  useQuery({
    queryKey: ['finance', 'salaries', month],
    queryFn: () => getSalaryMonth(month),
  });

export const useSetEmployeeSalary = () =>
  useApiMutation({
    mutationFn: ({
      employeeId,
      monthlyEur,
    }: {
      employeeId: number;
      monthlyEur: number | null;
    }) => setEmployeeSalary(employeeId, monthlyEur),
    invalidate: AFFECTED,
    successMessage: 'Rroga u ruajt',
  });

export const usePaySalary = () =>
  useApiMutation({
    mutationFn: paySalary,
    invalidate: AFFECTED,
    successMessage: 'Rroga u shënua si e paguar',
  });

export const useDeleteSalaryPayment = () =>
  useApiMutation({
    mutationFn: deleteSalaryPayment,
    invalidate: AFFECTED,
    successMessage: 'Pagesa u hoq',
  });
