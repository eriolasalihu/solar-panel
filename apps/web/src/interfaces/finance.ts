import type { FormModalState, PersonRef } from './common';
import type { DealOutcome } from './deals';

// Shapes returned by nestjs-api's /finance endpoints. Money is in EUR with
// two decimals; issuedAt, dueDate and paidAt are 'yyyy-MM-dd' strings.

export enum PaymentMethod {
  BANK_TRANSFER = 'BANK_TRANSFER',
  CASH = 'CASH',
  CARD = 'CARD',
  OTHER = 'OTHER',
}

/** Worked out by the server from the payments and dates, never stored. */
export enum InvoiceStatus {
  OPEN = 'OPEN',
  PARTIAL = 'PARTIAL',
  PAID = 'PAID',
  OVERDUE = 'OVERDUE',
  CANCELLED = 'CANCELLED',
}

export interface IPayment {
  id: number;
  invoiceId: number;
  amountEur: number;
  paidAt: string;
  method: PaymentMethod;
  note: string | null;
  createdAt: string;
}

export interface IInvoice {
  id: number;
  number: string;
  projectId: number;
  issuedAt: string;
  dueDate: string;
  amountEur: number;
  description: string | null;
  cancelledAt: string | null;
  createdById: number | null;
  createdBy: PersonRef | null;
  createdAt: string;
  updatedAt: string;
  project: { id: number; title: string; partner: { id: number; name: string } };
  /** Oldest first. */
  payments: IPayment[];
  paidEur: number;
  balanceEur: number;
  status: InvoiceStatus;
  /** 0 unless the invoice is overdue. */
  daysOverdue: number;
}

export interface IFinanceSummary {
  invoicedEur: number;
  paidEur: number;
  outstandingEur: number;
  overdueEur: number;
  overdueCount: number;
  openInvoiceCount: number;
  wonValueEur: number;
  /** Value of won projects not invoiced yet. */
  uninvoicedWonEur: number;
  /** The last 12 months, oldest first. */
  byMonth: { month: string; invoicedEur: number; paidEur: number }[];
}

export interface IProjectFinance {
  project: {
    id: number;
    title: string;
    outcome: DealOutcome;
    valueEur: number | null;
    partner: { id: number; name: string };
  };
  invoices: IInvoice[];
  totals: {
    invoicedEur: number;
    paidEur: number;
    balanceEur: number;
    overdueEur: number;
    /** null when the project has no value set. */
    uninvoicedEur: number | null;
  };
}

export interface InvoicePayload {
  projectId: number;
  issuedAt: string;
  dueDate: string;
  amountEur: number;
  /** Left out: the server numbers it (e.g. 2026-0007). */
  number?: string;
  description?: string | null;
}

export interface PaymentPayload {
  amountEur: number;
  paidAt: string;
  method?: PaymentMethod;
  note?: string | null;
}

/** `projectId` presets the project when adding from a project's page. */
export interface InvoiceFormState extends FormModalState {
  invoice?: IInvoice;
  projectId?: number;
}

// ---------- Finance office: bills received, expenses, salaries ----------
// Financa and the admins only (the API answers 403 to everyone else).

export enum FinanceCostKind {
  /** Faturë e marrë: has a due date and waits to be paid. */
  BILL = 'BILL',
  /** Shpenzim: paid the day it is written. */
  EXPENSE = 'EXPENSE',
}

export enum FinanceCostCategory {
  MATERIAL = 'MATERIAL',
  TRANSPORT = 'TRANSPORT',
  CUSTOMS = 'CUSTOMS',
  SUBCONTRACTOR = 'SUBCONTRACTOR',
  RENT = 'RENT',
  UTILITIES = 'UTILITIES',
  FUEL = 'FUEL',
  OFFICE = 'OFFICE',
  SERVICES = 'SERVICES',
  TAXES = 'TAXES',
  OTHER = 'OTHER',
}

/** The paper kept on a cost (signed links, see apiFileUrl). */
export interface IFinanceCostFile {
  name: string;
  mimeType: string | null;
  size: number | null;
  url: string;
  downloadUrl: string;
}

export interface IFinanceCost {
  id: number;
  kind: FinanceCostKind;
  /** yyyy-MM-dd: the bill's date, or the day of the expense. */
  date: string;
  amountEur: number;
  category: FinanceCostCategory;
  /** Who it is paid to. */
  party: string | null;
  documentNumber: string | null;
  description: string | null;
  dueDate: string | null;
  /** Null: a bill not paid yet. */
  paidAt: string | null;
  project: { id: number; title: string } | null;
  createdBy: { id: number; fullName: string } | null;
  file: IFinanceCostFile | null;
}

export interface IFinanceCostList {
  items: IFinanceCost[];
  totals: {
    count: number;
    totalEur: number;
    unpaidEur: number;
    unpaidCount: number;
  };
}

/** POST /finance/costs; PATCH takes any part of it (without `kind`). */
export interface FinanceCostPayload {
  kind: FinanceCostKind;
  date: string;
  amountEur: number;
  category: FinanceCostCategory;
  party: string | null;
  documentNumber: string | null;
  description: string | null;
  dueDate: string | null;
  paidAt: string | null;
  projectId: number | null;
}

export interface ISalaryPayment {
  id: number;
  amountEur: number;
  paidAt: string;
  note: string | null;
}

export interface ISalaryRow {
  employee: { id: number; fullName: string; role: string; department: string };
  /** Null: no salary set yet. */
  monthlyEur: number | null;
  /** Null: this month is not paid yet. */
  payment: ISalaryPayment | null;
}

/** GET /finance/salaries?month=yyyy-MM */
export interface ISalaryMonth {
  month: string;
  rows: ISalaryRow[];
  /** Paid this month to people no longer in Company structure. */
  former: { name: string; payment: ISalaryPayment }[];
  totals: {
    dueEur: number;
    paidEur: number;
    unpaidEur: number;
    unpaidCount: number;
    withoutSalary: number;
  };
}

export interface SalaryPaymentPayload {
  employeeId: number;
  /** yyyy-MM */
  month: string;
  amountEur: number;
  paidAt: string;
  note: string | null;
}
