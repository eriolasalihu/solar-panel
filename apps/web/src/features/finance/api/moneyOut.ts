import { apiClient } from '@/api/client';
import type { ContractHistoryEntry } from './types';

// Financa v2 · phase 2 (money out): Faturat e marra, the bill check page,
// Furnitorët and the supplier card. Routes under /finance/v2, 404 while the
// flag is off.

export type BillTag = 'PROJECT' | 'STOCK' | 'COMPANY';
export type BillStatus =
  | 'e_re'
  | 'ne_kontroll'
  | 'ne_rregull'
  | 'kontestuar'
  | 'pranuar_me_diference'
  | 'pritet_note'
  | 'mbyllur_me_note'
  | 'e_anuluar';
export type SupplierType =
  | 'PRODHUES_JASHTE'
  | 'FURNITOR_VENDOR'
  | 'NENKONTRAKTOR'
  | 'TRANSPORT'
  | 'DOGANE'
  | 'SHERBIME'
  | 'BANKE'
  | 'INSTITUCION';
export type SupplierState = 'borxh' | 'barazuar' | 'avans_i_dhene';

export interface Bill {
  id: number;
  supplier: { id: number; name: string } | null;
  legacyParty: string | null;
  supplierNo: string;
  issuedOn: string;
  receivedOn: string | null;
  netCents: number;
  vatCents: number;
  grossCents: number;
  creditNotesCents: number;
  tag: BillTag;
  project: { id: number; title: string; code: string | null } | null;
  category: { id: number; name: string; kind: string } | null;
  shipment: { id: number; name: string } | null;
  description: string | null;
  status: BillStatus;
  match: {
    compared: string[];
    result: 'none' | 'ok' | 'over';
    differenceCents: number;
    /** Lines that had something to compare with, and how many matched. */
    lines?: number;
    okLines?: number;
    over?: {
      measure: 'qty' | 'unit_price' | null;
      differenceBp: number | null;
    }[];
  };
  firstLine?: { description: string; qty: number; unit: string | null } | null;
  lineCount?: number;
  note: string | null;
  noteAt: string | null;
  decision: 'ACCEPT_DIFFERENCE' | 'REQUEST_CREDIT_NOTE' | null;
  decidedAt: string | null;
  cancelledAt: string | null;
  cancelNote: string | null;
  createdAt: string;
  legacy: boolean;
}

export interface BillCheck {
  id: number;
  billLineId: number | null;
  comparedWith: string;
  ref: string | null;
  measure: 'qty' | 'unit_price' | null;
  expected: number | null;
  found: number | null;
  differenceCents: number | null;
  differenceBp: number | null;
  result: 'ok' | 'over_tolerance';
}

export interface BillDetail extends Bill {
  extraction: { readFields?: string[] } | null;
  tolerance: { toleranceBp: number; toleranceMinCents: number };
  ibanOnBill: string | null;
  ibanWarning: string | null;
  ibanCheck?: 'verified' | 'unverified' | 'unknown' | null;
  supplierNui?: string | null;
  lines: {
    id: number;
    description: string;
    productId: number | null;
    qty: number;
    unit: string | null;
    unitPriceCents: number;
    netCents: number;
  }[];
  checks: BillCheck[];
  creditNotes: {
    id: number;
    number: string;
    issuedOn: string;
    grossCents: number;
    note: string | null;
  }[];
}

export interface BillsSummary {
  year: number;
  billsCents: number;
  billsCount: number;
  debtCents: number;
  debtSuppliers: number;
  contestedCents: number;
  contestedCount: number;
  advanceCents: number;
  advanceSuppliers: number;
  strip: Record<string, number>;
}

export interface BillLineInput {
  description: string;
  qty: number;
  unit?: string | null;
  unitPriceCents: number;
  netCents: number;
}

export interface BillInput {
  supplierId?: number | null;
  newSupplierName?: string | null;
  newSupplierNui?: string | null;
  supplierNo: string;
  issuedOn: string;
  receivedOn?: string | null;
  netCents: number;
  vatCents: number;
  grossCents: number;
  tag: BillTag;
  projectId?: number | null;
  categoryId?: number | null;
  shipmentId?: number | null;
  description?: string | null;
  ibanOnBill?: string | null;
  documentId?: number | null;
  lines?: BillLineInput[];
  readFields?: string[];
}

export interface BillReading {
  available: boolean;
  fields: Partial<{
    supplierName: string;
    supplierNui: string;
    supplierNo: string;
    issuedOn: string;
    netCents: number;
    vatCents: number;
    grossCents: number;
    iban: string;
    description: string;
  }>;
  lines: BillLineInput[];
  proposal: {
    supplier: { id: number; name: string } | null;
    newSupplier: string | null;
    tag: BillTag | null;
    categoryId: number | null;
    projectId: number | null;
  } | null;
}

export interface SupplierMoney {
  billsCents: number;
  creditNotesCents: number;
  paymentsCents: number;
  balanceCents: number;
  contestedCents: number;
  state: SupplierState;
  billsCount: number;
  creditNotesCount: number;
  paymentsCount: number;
  contestedCount: number;
  lastPaymentOn: string | null;
  lastPaymentCents: number | null;
}

export interface SupplierRow {
  id: number;
  name: string;
  country: string;
  supplierType: SupplierType | null;
  status: 'ACTIVE' | 'BLOCKED';
  nui: string | null;
  vatNo: string | null;
  address: string | null;
  prodataName: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  /** "Llogaria bankare": every active account verified / one not / none. */
  bankAccountState: 'verified' | 'unverified' | 'none';
  money: SupplierMoney;
}

export interface ClientRow {
  id: number;
  name: string;
  nui: string | null;
  prodataName: string | null;
  invoicesCount: number;
  invoicedCents: number;
  receivedCents: number;
  leftCents: number;
  lastReceiptOn: string | null;
}

export type Covered =
  | { kind: 'full' }
  | { kind: 'part'; cents: number }
  | { kind: 'none' }
  | { kind: 'contested' };

export type LedgerRow =
  | {
      kind: 'bill';
      date: string;
      amountCents: number;
      balanceAfterCents: number;
      billId: number;
      covered: Covered;
      ref: string;
      status: BillStatus | null;
      /** "Përshkrimi": the bill's description and project. */
      description?: string | null;
      project?: string | null;
    }
  | {
      kind: 'credit_note';
      date: string;
      amountCents: number;
      balanceAfterCents: number;
      id?: number;
      ref: string;
      billId: number | null;
    }
  | {
      kind: 'payment';
      date: string;
      amountCents: number;
      balanceAfterCents: number;
      id?: number;
      ref: string;
      source: 'banka' | 'me_dore';
    };

export interface SupplierBankAccount {
  id: number;
  iban: string;
  bank: string | null;
  active: boolean;
  verifiedAt: string | null;
  verifiedBy: { id: number; name: string | null } | null;
  verifyNote: string | null;
}

export interface SupplierCard extends Omit<
  SupplierRow,
  'money' | 'bankAccountState'
> {
  money: SupplierMoney;
  bankAccounts: SupplierBankAccount[];
  ledger: LedgerRow[];
  cancelledBills: number;
}

export interface Category {
  id: number;
  name: string;
  kind: 'PROJECT_COST' | 'OVERHEAD';
}

export interface CreditNoteInput {
  number: string;
  issuedOn: string;
  grossCents: number;
  netCents?: number | null;
  note?: string | null;
  documentId?: number | null;
  billId?: number | null;
}

const base = '/finance/v2';
const get = async <T>(url: string, params?: object) =>
  (await apiClient.get<T>(`${base}${url}`, { params })).data;
const post = async <T>(url: string, body: object = {}) =>
  (await apiClient.post<T>(`${base}${url}`, body)).data;
const patch = async <T>(url: string, body: object = {}) =>
  (await apiClient.patch<T>(`${base}${url}`, body)).data;

export const moneyOut = {
  billsSummary: () => get<BillsSummary>('/bills/summary'),
  bills: () => get<Bill[]>('/bills'),
  bill: (id: number) => get<BillDetail>(`/bills/${id}`),
  billHistory: (id: number) =>
    get<ContractHistoryEntry[]>(`/bills/${id}/history`),
  categories: () => get<Category[]>('/bills/categories'),
  createBill: (input: BillInput) =>
    post<{ bill: BillDetail; warnings: { code: string; message: string }[] }>(
      '/bills',
      input,
    ),
  updateBill: (
    id: number,
    input: Partial<
      Pick<BillInput, 'tag' | 'projectId' | 'categoryId' | 'description'>
    >,
  ) => patch<BillDetail>(`/bills/${id}`, input),
  billNote: (id: number, note: string) =>
    post<BillDetail>(`/bills/${id}/note`, { note }),
  decide: (
    id: number,
    decision: 'ACCEPT_DIFFERENCE' | 'REQUEST_CREDIT_NOTE',
    note?: string | null,
  ) => post<BillDetail>(`/bills/${id}/decision`, { decision, note }),
  billCreditNote: (id: number, input: CreditNoteInput) =>
    post<BillDetail>(`/bills/${id}/credit-notes`, input),
  cancelBill: (id: number, note: string) =>
    post<BillDetail>(`/bills/${id}/cancel`, { note }),
  readBill: (documentId: number) =>
    post<BillReading>(`/documents/${documentId}/read-bill`),

  suppliers: () => get<SupplierRow[]>('/suppliers'),
  supplierOptions: () =>
    get<{ id: number; name: string; nui: string | null }[]>(
      '/suppliers/options',
    ),
  clients: () => get<ClientRow[]>('/clients'),
  supplier: (id: number) => get<SupplierCard>(`/suppliers/${id}`),
  createSupplier: (input: {
    name: string;
    supplierType?: SupplierType | null;
  }) => post<SupplierRow>('/suppliers', input),
  updateSupplier: (
    id: number,
    input: Partial<
      Pick<
        SupplierRow,
        | 'name'
        | 'supplierType'
        | 'status'
        | 'nui'
        | 'vatNo'
        | 'address'
        | 'prodataName'
        | 'country'
      >
    >,
  ) => patch<SupplierCard>(`/suppliers/${id}`, input),
  addBankAccount: (id: number, iban: string, bank: string | null) =>
    post<SupplierCard>(`/suppliers/${id}/bank-accounts`, { iban, bank }),
  verifyBankAccount: (accountId: number, note: string) =>
    post<SupplierCard>(`/supplier-bank-accounts/${accountId}/verify`, { note }),
  addPayment: (
    id: number,
    input: { paidOn: string; amountCents: number; note?: string | null },
  ) => post<SupplierCard>(`/suppliers/${id}/payments`, input),
  cancelPayment: (paymentId: number, note: string) =>
    post<SupplierCard>(`/supplier-payments/${paymentId}/cancel`, { note }),
  supplierCreditNote: (id: number, input: CreditNoteInput) =>
    post<SupplierCard>(`/suppliers/${id}/credit-notes`, input),
};
