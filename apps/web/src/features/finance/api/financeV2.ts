import { apiClient } from '@/api/client';
import type {
  AnnexInput,
  ClientInvoice,
  ContractHistoryEntry,
  ProjectWithoutContract,
  Contract,
  ContractInput,
  ContractType,
  DocumentType,
  FinanceDocument,
  FinanceStatus,
  InstallmentPlanInput,
  InvoiceInput,
  InvoiceReading,
  InvoicesSummary,
  MissingDocument,
  Overview,
  SaveWarning,
  SotTask,
} from './types';

/** A bank guarantee on a contract; documents link as "FinanceGuarantee". */
export interface Guarantee {
  id: number;
  contract: {
    id: number;
    number: string;
    partner: { id: number; name: string } | null;
    project: { id: number; title: string; code: string | null } | null;
  };
  bankName: string;
  kind: string;
  amountCents: number;
  issuedOn: string | null;
  expiresOn: string | null;
  note: string | null;
  daysLeft: number | null;
  /** expiring = within contract_reminder_days */
  state: 'active' | 'expiring' | 'expired';
}

export interface GuaranteeInput {
  bankName: string;
  kind: string;
  amountCents: number;
  issuedOn?: string | null;
  expiresOn?: string | null;
  note?: string | null;
}

/** One alarm per contract end or guarantee expiry within the reminder days. */
export interface ContractAlarm {
  kind: 'contract_ends' | 'guarantee_expires';
  on: string;
  daysLeft: number;
  contractId: number;
  contractNumber: string;
  guaranteeId: number | null;
  title: string;
  detail: string | null;
}

// Financa v2 routes (all under /finance/v2). Every route but /status
// answers 404 while the server's FINANCA_V2 is off.

const get = async <T>(url: string, params?: object) =>
  (await apiClient.get<T>(`/finance/v2${url}`, { params })).data;
const post = async <T>(url: string, body: object = {}) =>
  (await apiClient.post<T>(`/finance/v2${url}`, body)).data;
const patch = async <T>(url: string, body: object = {}) =>
  (await apiClient.patch<T>(`/finance/v2${url}`, body)).data;
const put = async <T>(url: string, body: object = {}) =>
  (await apiClient.put<T>(`/finance/v2${url}`, body)).data;

export const financeV2 = {
  status: () => get<FinanceStatus>('/status'),

  overview: () => get<Overview>('/overview'),
  sot: () => get<SotTask[]>('/sot'),

  contracts: (type?: ContractType) =>
    get<Contract[]>('/contracts', type ? { type } : undefined),
  contract: (id: number) => get<Contract>(`/contracts/${id}`),
  contractHistory: (id: number) =>
    get<ContractHistoryEntry[]>(`/contracts/${id}/history`),
  projectsWithoutContract: () =>
    get<ProjectWithoutContract[]>('/contracts/missing-client'),
  addAnnex: (id: number, input: AnnexInput) =>
    post<Contract>(`/contracts/${id}/annexes`, input),
  createContract: (input: ContractInput) => post<Contract>('/contracts', input),
  updateContract: (id: number, input: Partial<ContractInput>) =>
    patch<Contract>(`/contracts/${id}`, input),
  replacePlan: (id: number, installments: InstallmentPlanInput[]) =>
    put<Contract>(`/contracts/${id}/plan`, { installments }),
  cancelContract: (id: number, note: string) =>
    post<void>(`/contracts/${id}/cancel`, { note }),
  setExpected: (installmentId: number, expectedOn: string | null) =>
    patch<Contract>(`/installments/${installmentId}/expected`, { expectedOn }),
  markReady: (installmentId: number) =>
    post<Contract>(`/installments/${installmentId}/ready`),
  faturo: (installmentId: number) =>
    post<Contract>(`/installments/${installmentId}/faturo`),

  // Bank guarantees (spec 8.7, D-8) and "Alarmet e kontratave".
  guarantees: () => get<Guarantee[]>('/guarantees'),
  contractGuarantees: (id: number) =>
    get<Guarantee[]>(`/contracts/${id}/guarantees`),
  addGuarantee: (id: number, input: GuaranteeInput) =>
    post<Guarantee[]>(`/contracts/${id}/guarantees`, input),
  cancelGuarantee: (id: number, note: string) =>
    post<Guarantee[]>(`/guarantees/${id}/cancel`, { note }),
  contractAlarms: () => get<ContractAlarm[]>('/contracts/alarms'),

  invoicesSummary: (year?: number) =>
    get<InvoicesSummary>('/invoices/summary', year ? { year } : undefined),
  invoices: () => get<ClientInvoice[]>('/invoices'),
  createInvoice: (input: InvoiceInput) =>
    post<{ invoice: ClientInvoice; warnings: SaveWarning[] }>(
      '/invoices',
      input,
    ),
  setProdataNo: (id: number, prodataNo: string) =>
    patch<ClientInvoice>(`/invoices/${id}/prodata-no`, { prodataNo }),
  cancelInvoice: (id: number, note: string) =>
    post<void>(`/invoices/${id}/cancel`, { note }),
  markPaid: (
    id: number,
    input: { paidOn: string; amountCents: number; note?: string | null },
  ) => post<ClientInvoice>(`/invoices/${id}/receipts`, input),

  documents: (type?: DocumentType) =>
    get<FinanceDocument[]>('/documents', type ? { type } : undefined),
  missingDocuments: () => get<MissingDocument[]>('/documents/missing'),
  documentsFor: (recordType: string, recordId: number) =>
    get<FinanceDocument[]>(`/documents/for/${recordType}/${recordId}`),
  uploadDocument: (
    file: File,
    meta: {
      type: DocumentType;
      docDate?: string;
      partnerId?: number;
      projectId?: number;
    },
  ) => {
    const form = new FormData();
    form.append('type', meta.type);
    if (meta.docDate) form.append('docDate', meta.docDate);
    if (meta.partnerId) form.append('partnerId', String(meta.partnerId));
    if (meta.projectId) form.append('projectId', String(meta.projectId));
    form.append('file', file);
    return post<FinanceDocument>('/documents', form);
  },
  linkDocument: (id: number, recordType: string, recordId: number) =>
    post<FinanceDocument>(`/documents/${id}/links`, { recordType, recordId }),
  cancelDocument: (id: number, note: string) =>
    post<void>(`/documents/${id}/cancel`, { note }),
  readInvoice: (documentId: number) =>
    post<InvoiceReading>(`/documents/${documentId}/read-invoice`),
};
