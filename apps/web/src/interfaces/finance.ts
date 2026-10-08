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
