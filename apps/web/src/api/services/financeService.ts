import { apiClient } from '@/api/client';
import type {
  FinanceCostKind,
  FinanceCostPayload,
  IFinanceCost,
  IFinanceCostList,
  IFinanceSummary,
  ISalaryMonth,
  SalaryPaymentPayload,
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

// ---------- Finance office: bills received, expenses, salaries ----------

export async function getFinanceCosts(
  kind: FinanceCostKind,
): Promise<IFinanceCostList> {
  const { data } = await apiClient.get<IFinanceCostList>('/finance/costs', {
    params: { kind },
  });
  return data;
}

export async function createFinanceCost(
  payload: FinanceCostPayload,
): Promise<IFinanceCost> {
  const { data } = await apiClient.post<IFinanceCost>(
    '/finance/costs',
    payload,
  );
  return data;
}

export async function updateFinanceCost(
  id: number,
  payload: Partial<Omit<FinanceCostPayload, 'kind'>>,
): Promise<IFinanceCost> {
  const { data } = await apiClient.patch<IFinanceCost>(
    `/finance/costs/${id}`,
    payload,
  );
  return data;
}

export async function deleteFinanceCost(id: number): Promise<void> {
  await apiClient.delete(`/finance/costs/${id}`);
}

/** Keeps the paper (PDF, photo, Word, Excel) on a cost, replacing one. */
export async function attachFinanceCostFile(
  id: number,
  file: File,
): Promise<IFinanceCost> {
  const body = new FormData();
  body.append('file', file, file.name);
  const { data } = await apiClient.post<IFinanceCost>(
    `/finance/costs/${id}/file`,
    body,
  );
  return data;
}

export async function removeFinanceCostFile(id: number): Promise<IFinanceCost> {
  const { data } = await apiClient.delete<IFinanceCost>(
    `/finance/costs/${id}/file`,
  );
  return data;
}

export async function getSalaryMonth(month: string): Promise<ISalaryMonth> {
  const { data } = await apiClient.get<ISalaryMonth>('/finance/salaries', {
    params: { month },
  });
  return data;
}

export async function setEmployeeSalary(
  employeeId: number,
  monthlyEur: number | null,
): Promise<void> {
  await apiClient.put(`/finance/salaries/employees/${employeeId}`, {
    monthlyEur,
  });
}

export async function paySalary(payload: SalaryPaymentPayload): Promise<void> {
  await apiClient.post('/finance/salaries/payments', payload);
}

export async function deleteSalaryPayment(id: number): Promise<void> {
  await apiClient.delete(`/finance/salaries/payments/${id}`);
}
