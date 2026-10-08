import { apiClient } from '@/api/client';
import type {
  IFinanceSummary,
  IInvoice,
  InvoicePayload,
  IProjectFinance,
  PaymentPayload,
} from '@/interfaces';

export async function getFinanceSummary(): Promise<IFinanceSummary> {
  const { data } = await apiClient.get<IFinanceSummary>('/finance/summary');
  return data;
}

export async function getInvoices(): Promise<IInvoice[]> {
  const { data } = await apiClient.get<IInvoice[]>('/finance/invoices');
  return data;
}

export async function getProjectFinance(
  projectId: number,
): Promise<IProjectFinance> {
  const { data } = await apiClient.get<IProjectFinance>(
    `/finance/projects/${projectId}`,
  );
  return data;
}

export async function createInvoice(
  payload: InvoicePayload,
): Promise<IInvoice> {
  const { data } = await apiClient.post<IInvoice>('/finance/invoices', payload);
  return data;
}

export async function updateInvoice(
  id: number,
  payload: Partial<InvoicePayload>,
): Promise<IInvoice> {
  const { data } = await apiClient.patch<IInvoice>(
    `/finance/invoices/${id}`,
    payload,
  );
  return data;
}

export async function deleteInvoice(id: number): Promise<void> {
  await apiClient.delete(`/finance/invoices/${id}`);
}

export async function setInvoiceCancelled(
  id: number,
  cancelled: boolean,
): Promise<IInvoice> {
  const { data } = await apiClient.post<IInvoice>(
    `/finance/invoices/${id}/${cancelled ? 'cancel' : 'reopen'}`,
  );
  return data;
}

export async function addPayment(
  invoiceId: number,
  payload: PaymentPayload,
): Promise<IInvoice> {
  const { data } = await apiClient.post<IInvoice>(
    `/finance/invoices/${invoiceId}/payments`,
    payload,
  );
  return data;
}

export async function deletePayment(id: number): Promise<IInvoice> {
  const { data } = await apiClient.delete<IInvoice>(`/finance/payments/${id}`);
  return data;
}
