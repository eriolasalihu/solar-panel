import { apiClient } from '@/api/client';

// Financa v2 · phase 3: Pagesat & Banka, Kredia, the overdraft, planned
// payments, the tax calendar, the forecast and Krahaso me Pro-Data.

type Ref = { id: number; name: string };

export interface BankAccount {
  id: number;
  name: string;
  bank: string | null;
  iban: string | null;
  openingCents: number;
  openingOn: string | null;
  balanceCents: number;
  dataUntil: string | null;
  stale: boolean;
  lines: number;
  unlinked: number;
  overdraft: {
    id: number;
    rateBp: number;
    endsOn: string | null;
    limitCents: number;
    usedCents: number;
    freeCents: number;
  } | null;
}

export interface BankAccounts {
  accounts: BankAccount[];
  totalCents: number;
  dataUntil: string | null;
  unlinked: number;
  staleDays: number;
}

export type LinkKind = 'receipt' | 'supplier_payment' | 'loan' | 'plain';

export interface BankLine {
  id: number;
  account: Ref;
  prodataId: string | null;
  valueOn: string;
  subject: string | null;
  accountCode: string | null;
  accountName: string | null;
  description: string | null;
  reference: string | null;
  employee: string | null;
  inCents: number;
  outCents: number;
  linkKind: LinkKind | null;
  linkState: 'auto' | 'confirmed' | 'unlinked';
  partner: Ref | null;
  supplier: Ref | null;
  invoices: { id: number; prodataNo: string | null; cents: number }[];
  looseCents: number;
  loanLine: { loanId: number; no: number } | null;
}

export interface BankImportRow {
  id: number;
  account: Ref;
  document: { id: number; fileName: string } | null;
  fromOn: string | null;
  toOn: string | null;
  status: 'proposed' | 'confirmed' | 'cancelled';
  total: number;
  skipped: number;
  linked: number;
  unlinked: number;
  createdAt: string;
  confirmedAt: string | null;
}

export interface ProposalLine {
  rowNo: number;
  prodataId: string | null;
  valueOn: string;
  subject: string | null;
  accountCode: string | null;
  accountName: string | null;
  description: string | null;
  reference: string | null;
  inCents: number;
  outCents: number;
  state: 'auto' | 'unlinked';
  via: 'loan' | 'subject' | 'learned' | 'account' | null;
  kind: LinkKind | 'unlinked';
  reason: 'unknown_subject' | 'wrong_direction' | 'no_subject' | null;
  partner: Ref | null;
  supplier: Ref | null;
  loan: { id: number; bank: string } | null;
  invoices: { id: number; prodataNo: string | null; cents: number }[];
  looseCents: number;
}

export interface BankImport {
  id: number;
  account: Ref;
  document: { id: number; fileName: string } | null;
  fromOn: string | null;
  toOn: string | null;
  status: 'proposed' | 'confirmed' | 'cancelled';
  problems: string[];
  total: number;
  skipped: number;
  linked: number;
  unlinked: number;
  newPartners: unknown[];
  lines: ProposalLine[];
}

export interface SupplierPaymentRow {
  id: number;
  supplier: Ref;
  paidOn: string;
  amountCents: number;
  source: 'banka' | 'me_dore';
  note: string | null;
}

export interface LoanRow {
  no: number;
  dueOn: string;
  paymentCents: number;
  interestCents: number;
  principalCents: number;
  balanceCents: number;
}

export interface LoanLine extends LoanRow {
  paidOn: string | null;
}

export interface Loan {
  id: number;
  bank: string;
  bankSubject: string | null;
  principalCents: number;
  rateBp: number;
  months: number;
  firstPaymentOn: string | null;
  planVersion: number;
  next: LoanLine | null;
  paidSoFarCents: number;
  leftToPayCents: number;
  interestPaidInYearCents: number;
  monthlyCents: number;
  paidLines: number;
  lines: number;
}

export interface LoanDetail extends Loan {
  plan: (LoanLine & {
    id: number;
    status: 'paguar' | 'i_ardhshmi' | 'per_tu_paguar';
    fromBank: boolean;
  })[];
}

export interface LoanPlanReading {
  rows: LoanRow[];
  badRows: number[];
  principalCents: number;
  months: number;
  firstPaymentOn: string;
  problems: string[];
}

export interface PlannedPayment {
  id: number;
  plannedOn: string;
  monthOnly: boolean;
  amountCents: number;
  whatFor: string;
  supplier: Ref | null;
  done: boolean;
  doneAt: string | null;
}

export interface TaxDeadline {
  id: number;
  kind: string;
  label: string;
  dueOn: string;
  done: boolean;
  doneAt: string | null;
  daysLeft: number;
}

export type ForecastResult =
  'mjafton' | 'ngushte' | 'me_overdraft' | 'nuk_mjafton';

export interface ForecastPoint {
  on: string;
  balanceCents: number;
  result: ForecastResult;
}

export interface Forecast {
  startOn: string;
  endOn: string;
  weeks: (ForecastPoint & { week: number })[];
  onDates: ForecastPoint[];
  lowest: ForecastPoint;
  expectedInCents: number;
  plannedOutCents: number;
  bankKnown: boolean;
  startBalanceCents: number;
  safetyCents: number;
  overdraftFreeCents: number;
  inputs: {
    salariesCents: number;
    salariesFrom: 'setting' | 'bank';
    taxesCents: number;
    taxesFrom: 'setting' | 'bank';
    feesCents: number;
    loanLines: number;
    planned: number;
    thisMonth: string;
  };
  noExpectedDateCents: number;
  supplierDebt: {
    debtCents: number;
    plannedToDebtorsCents: number;
    lowestIfAllPaidCents: number;
  };
}

export interface KartelaCompare {
  supplier: Ref;
  app: {
    balanceCents: number;
    billsCents: number;
    creditNotesCents: number;
    paymentsCents: number;
  };
  prodata: {
    balanceCents: number;
    lastBalanceCents: number | null;
    creditCents: number;
    debitCents: number;
    lines: {
      rowNo: number;
      date: string;
      document: string;
      description: string;
      debitCents: number;
      creditCents: number;
      balanceCents: number | null;
    }[];
    badRows: number[];
  };
  differenceCents: number;
}

export interface LinkInput {
  kind: 'RECEIPT' | 'SUPPLIER_PAYMENT' | 'LOAN' | 'PLAIN';
  partnerId?: number | null;
  supplierId?: number | null;
  newSupplierName?: string | null;
  loanId?: number | null;
  remember?: boolean;
}

const base = '/finance/v2';
const get = async <T>(url: string, params?: object) =>
  (await apiClient.get<T>(`${base}${url}`, { params })).data;
const post = async <T>(url: string, body: object = {}) =>
  (await apiClient.post<T>(`${base}${url}`, body)).data;
const patch = async <T>(url: string, body: object = {}) =>
  (await apiClient.patch<T>(`${base}${url}`, body)).data;

export const bankApi = {
  accounts: () => get<BankAccounts>('/bank/accounts'),
  updateAccount: (
    id: number,
    input: {
      openingCents?: number;
      openingOn?: string | null;
      iban?: string | null;
    },
  ) => patch<unknown>(`/bank/accounts/${id}`, input),
  lines: (q: { accountId?: number; unlinked?: boolean; take?: number }) =>
    get<BankLine[]>('/bank/lines', q),
  linkLine: (id: number, input: LinkInput) =>
    post<BankLine>(`/bank/lines/${id}/link`, input),
  imports: () => get<BankImportRow[]>('/bank/imports'),
  getImport: (id: number) => get<BankImport>(`/bank/imports/${id}`),
  propose: (documentId: number, bankAccountId: number) =>
    post<BankImport>('/bank/imports', { documentId, bankAccountId }),
  confirm: (id: number) => post<BankImport>(`/bank/imports/${id}/confirm`),
  cancelImport: (id: number, note: string) =>
    post<unknown>(`/bank/imports/${id}/cancel`, { note }),
  supplierPayments: () => get<SupplierPaymentRow[]>('/bank/supplier-payments'),

  loans: () => get<Loan[]>('/loans'),
  loan: (id: number) => get<LoanDetail>(`/loans/${id}`),
  readPlan: (documentId: number) =>
    post<LoanPlanReading>('/loans/read-plan', { documentId }),
  createLoan: (input: {
    bank: string;
    bankSubject?: string | null;
    principalCents: number;
    rateBp: number;
    months: number;
    documentId?: number | null;
    rows: LoanRow[];
  }) => post<LoanDetail>('/loans', input),
  newPlan: (
    id: number,
    input: {
      principalCents?: number;
      rateBp?: number;
      documentId?: number | null;
      rows: LoanRow[];
    },
  ) => post<LoanDetail>(`/loans/${id}/plan`, input),
  updateLoan: (id: number, input: { bankSubject?: string | null }) =>
    patch<LoanDetail>(`/loans/${id}`, input),
  markLoanLinePaid: (lineId: number, paidOn: string) =>
    post<LoanDetail>(`/loan-lines/${lineId}/paid`, { paidOn }),
  setOverdraft: (input: {
    bankAccountId: number;
    limitCents: number;
    rateBp: number;
    endsOn?: string | null;
  }) => post<{ ok: true }>('/overdrafts', input),
  cancelOverdraft: (id: number, note: string) =>
    post<{ ok: true }>(`/overdrafts/${id}/cancel`, { note }),

  planned: () =>
    get<{ rows: PlannedPayment[]; openCents: number }>('/planned-payments'),
  addPlanned: (input: {
    plannedOn: string;
    monthOnly?: boolean;
    amountCents: number;
    whatFor: string;
    supplierId?: number | null;
  }) => post<unknown>('/planned-payments', input),
  donePlanned: (id: number) => post<unknown>(`/planned-payments/${id}/done`),
  cancelPlanned: (id: number, note: string) =>
    post<unknown>(`/planned-payments/${id}/cancel`, { note }),

  taxes: () => get<TaxDeadline[]>('/taxes'),
  taxDone: (id: number, done: boolean) =>
    post<unknown>(`/taxes/${id}/${done ? 'done' : 'reopen'}`),
  updateTax: (id: number, input: { dueOn?: string; label?: string }) =>
    patch<unknown>(`/taxes/${id}`, input),

  forecast: () => get<Forecast>('/forecast'),
  compareKartela: (supplierId: number, documentId: number) =>
    post<KartelaCompare>(`/suppliers/${supplierId}/kartela`, { documentId }),
};
