import { Prisma } from '@prisma/client';
import {
  Cents,
  InstallmentMoney,
  InstallmentStatus,
  installmentStatus,
  InvoiceMoney,
  invoiceLeft,
  invoiceStatus,
  InvoiceStatus,
  toCents,
} from './engine';

// The edge between the database (Decimal, Date) and the engine (cents,
// ISO days). Services load rows, map them here, and never add up money
// themselves (spec 4.3).

export const isoDay = (d: Date | null | undefined): string | null =>
  d ? d.toISOString().slice(0, 10) : null;

/** A DATE column value from an ISO day. */
export const dayDate = (iso: string | null | undefined): Date | null =>
  iso ? new Date(`${iso}T00:00:00.000Z`) : null;

export const invoiceWithPayments = {
  payments: { where: { cancelledAt: null } },
  creditNotes: { where: { cancelledAt: null }, select: { grossEur: true } },
} satisfies Prisma.InvoiceInclude;

export type InvoiceWithPayments = Prisma.InvoiceGetPayload<{
  include: typeof invoiceWithPayments;
}>;

export const toInvoiceMoney = (i: InvoiceWithPayments): InvoiceMoney => ({
  grossCents: toCents(i.amountEur),
  creditNotesCents: i.creditNotes.reduce((a, c) => a + toCents(c.grossEur), 0),
  receivedCents: i.payments.reduce((a, p) => a + toCents(p.amountEur), 0),
  cancelled: i.cancelledAt != null,
});

export interface InvoiceView {
  status: InvoiceStatus;
  grossCents: Cents;
  receivedCents: Cents;
  leftCents: Cents;
}

export const invoiceView = (i: InvoiceWithPayments): InvoiceView => {
  const m = toInvoiceMoney(i);
  return {
    status: invoiceStatus(m),
    grossCents: m.grossCents,
    receivedCents: m.receivedCents,
    leftCents: invoiceLeft(m),
  };
};

export interface InstallmentRow {
  amountGrossEur: Prisma.Decimal;
  workflow: 'PLANIFIKUAR' | 'GATI' | 'PER_FATURIM';
  invoices: InvoiceWithPayments[];
}

export const toInstallmentMoney = (k: InstallmentRow): InstallmentMoney => {
  const live = k.invoices
    .filter((i) => i.cancelledAt == null)
    .map(toInvoiceMoney);
  return {
    amountGrossCents: toCents(k.amountGrossEur),
    workflow: k.workflow.toLowerCase() as InstallmentMoney['workflow'],
    invoicedGrossCents: live.reduce(
      (a, i) => a + i.grossCents - i.creditNotesCents,
      0,
    ),
    receivedCents: live.reduce((a, i) => a + i.receivedCents, 0),
  };
};

export interface InstallmentView extends InstallmentMoney {
  status: InstallmentStatus;
  leftCents: Cents;
}

export const installmentView = (k: InstallmentRow): InstallmentView => {
  const m = toInstallmentMoney(k);
  return {
    ...m,
    status: installmentStatus(m),
    leftCents: Math.max(0, m.amountGrossCents - m.receivedCents),
  };
};
