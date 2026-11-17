import { skipToken, useQuery } from '@tanstack/react-query';
import {
  addPayment,
  attachFinanceCostFile,
  createFinanceCost,
  createInvoice,
  deleteFinanceCost,
  deleteSalaryPayment,
  getFinanceCosts,
  getSalaryMonth,
  paySalary,
  removeFinanceCostFile,
  setEmployeeSalary,
  updateFinanceCost,
  deleteInvoice,
  deletePayment,
  getFinanceSummary,
  getInvoices,
  getProjectFinance,
  setInvoiceCancelled,
  updateInvoice,
} from '@/api/services';
import type {
  FinanceCostKind,
  FinanceCostPayload,
  InvoicePayload,
  PaymentPayload,
} from '@/interfaces';
import { useApiMutation } from './useApiMutation';

// Summary, invoice list and a project's invoices all live under 'finance',
// so one invalidation refreshes every money figure on screen.
const AFFECTED = [['finance']] as const;

export const useFinanceSummary = () =>
  useQuery({ queryKey: ['finance', 'summary'], queryFn: getFinanceSummary });

export const useInvoices = () =>
  useQuery({ queryKey: ['finance', 'invoices'], queryFn: getInvoices });

export const useProjectFinance = (projectId: number | null) =>
  useQuery({
    queryKey: ['finance', 'project', projectId],
    queryFn:
      projectId === null ? skipToken : () => getProjectFinance(projectId),
  });

export const useCreateInvoice = () =>
  useApiMutation({
    mutationFn: createInvoice,
    invalidate: AFFECTED,
    successMessage: (invoice) => `Fatura ${invoice.number} u krijua`,
  });

export const useUpdateInvoice = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Partial<InvoicePayload>;
    }) => updateInvoice(id, payload),
    invalidate: AFFECTED,
    successMessage: (invoice) => `Fatura ${invoice.number} u ndryshua`,
  });

export const useDeleteInvoice = () =>
  useApiMutation({
    mutationFn: deleteInvoice,
    invalidate: AFFECTED,
    successMessage: 'Fatura u fshi',
  });

export const useSetInvoiceCancelled = () =>
  useApiMutation({
    mutationFn: ({ id, cancelled }: { id: number; cancelled: boolean }) =>
      setInvoiceCancelled(id, cancelled),
    invalidate: AFFECTED,
    successMessage: (invoice, { cancelled }) =>
      `Fatura ${invoice.number} u ${cancelled ? 'anulua' : 'rihap'}`,
  });

export const useAddPayment = () =>
  useApiMutation({
    mutationFn: ({
      invoiceId,
      payload,
    }: {
      invoiceId: number;
      payload: PaymentPayload;
    }) => addPayment(invoiceId, payload),
    invalidate: AFFECTED,
    successMessage: 'Pagesa u regjistrua',
  });

export const useDeletePayment = () =>
  useApiMutation({
    mutationFn: deletePayment,
    invalidate: AFFECTED,
    successMessage: 'Pagesa u fshi',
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
