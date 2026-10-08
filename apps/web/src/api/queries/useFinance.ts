import { skipToken, useQuery } from '@tanstack/react-query';
import {
  addPayment,
  createInvoice,
  deleteInvoice,
  deletePayment,
  getFinanceSummary,
  getInvoices,
  getProjectFinance,
  setInvoiceCancelled,
  updateInvoice,
} from '@/api/services';
import type { InvoicePayload, PaymentPayload } from '@/interfaces';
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
