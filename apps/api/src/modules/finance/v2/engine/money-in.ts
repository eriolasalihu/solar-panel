// Money in (spec 6.1): contract → këste → invoices from Pro-Data → receipts.

import { BasisPoints, Cents, grossFromNet, sum, sumBy } from './money';

/** Këst statuses in order. The first three are set by people and signals;
 *  the last three follow from the invoices and receipts. */
export const INSTALLMENT_STATUSES = [
  'planifikuar',
  'gati',
  'per_faturim',
  'faturuar',
  'pjeserisht',
  'paguar',
] as const;
export type InstallmentStatus = (typeof INSTALLMENT_STATUSES)[number];

/** The part of the status a person or a signal sets. */
export type InstallmentWorkflow = 'planifikuar' | 'gati' | 'per_faturim';

export type InvoiceStatus = 'e_hapur' | 'pjeserisht' | 'e_paguar' | 'e_anuluar';

export interface InvoiceMoney {
  grossCents: Cents;
  /** Credit notes to the client on this invoice. */
  creditNotesCents: Cents;
  /** Receipts on this invoice. */
  receivedCents: Cents;
  cancelled: boolean;
}

/** What is left to collect on one invoice (never below zero). */
export const invoiceLeft = (inv: InvoiceMoney): Cents =>
  inv.cancelled
    ? 0
    : Math.max(0, inv.grossCents - inv.creditNotesCents - inv.receivedCents);

export const invoiceStatus = (inv: InvoiceMoney): InvoiceStatus => {
  if (inv.cancelled || inv.creditNotesCents >= inv.grossCents)
    return 'e_anuluar';
  if (invoiceLeft(inv) === 0) return 'e_paguar';
  if (inv.receivedCents > 0) return 'pjeserisht';
  return 'e_hapur';
};

export interface InstallmentMoney {
  amountGrossCents: Cents;
  workflow: InstallmentWorkflow;
  /** Gross of the këst's invoices that are not cancelled, less credit notes. */
  invoicedGrossCents: Cents;
  /** Receipts on the këst's invoices. */
  receivedCents: Cents;
}

/**
 * The shown status. Money decides once an invoice exists; before that the
 * stored workflow step does.
 */
export const installmentStatus = (k: InstallmentMoney): InstallmentStatus => {
  if (k.receivedCents > 0 && k.receivedCents >= k.amountGrossCents)
    return 'paguar';
  if (k.receivedCents > 0) return 'pjeserisht';
  if (k.invoicedGrossCents > 0) return 'faturuar';
  return k.workflow;
};

/** Left to collect on a këst: its amount less what was received on it. */
export const installmentLeft = (k: InstallmentMoney): Cents =>
  Math.max(0, k.amountGrossCents - k.receivedCents);

// ---------- Payment plan check (6.1 step 2) ----------

export interface PlanInstallment {
  /** null for a këst added by an annex (it has an amount, not a share). */
  shareBp: BasisPoints | null;
  amountGrossCents: Cents;
}

export interface PlanContract {
  grossCents: Cents;
  vatBp: BasisPoints;
  /** Net change of each signed annex. */
  annexNetChangesCents: Cents[];
}

export type PlanProblem = 'shares_not_100' | 'amounts_not_contract';

export interface PlanCheck {
  ok: boolean;
  problems: PlanProblem[];
  sharesBp: BasisPoints;
  amountsCents: Cents;
  expectedCents: Cents;
}

/** Contract gross plus the gross of every annex. */
export const contractGrossWithAnnexes = (c: PlanContract): Cents =>
  c.grossCents +
  sum(c.annexNetChangesCents.map((n) => grossFromNet(n, c.vatBp)));

/**
 * Save is refused unless the shares add up to 100% and the amounts to the
 * contract gross plus annexes.
 */
export const checkPlan = (
  contract: PlanContract,
  plan: readonly PlanInstallment[],
): PlanCheck => {
  const sharesBp = sum(plan.map((k) => k.shareBp ?? 0));
  const amountsCents = sumBy(plan, (k) => k.amountGrossCents);
  const expectedCents = contractGrossWithAnnexes(contract);
  const problems: PlanProblem[] = [];
  if (sharesBp !== 10_000) problems.push('shares_not_100');
  if (amountsCents !== expectedCents) problems.push('amounts_not_contract');
  return {
    ok: problems.length === 0,
    problems,
    sharesBp,
    amountsCents,
    expectedCents,
  };
};

// ---------- Signals (6.1 step 3) ----------

export type InstallmentSignal = 'signing' | 'phase' | 'manual';

export interface SignalState {
  signal: InstallmentSignal;
  phaseRef: string | null;
  workflow: InstallmentWorkflow;
}

export type SignalEvent =
  | { kind: 'signed' }
  | { kind: 'phase_done'; phaseRef: string }
  | { kind: 'manual' };

/** Does this event make a planned këst ready? Only `planifikuar` moves. */
export const signalMakesReady = (
  k: SignalState,
  event: SignalEvent,
): boolean => {
  if (k.workflow !== 'planifikuar') return false;
  switch (event.kind) {
    case 'signed':
      return k.signal === 'signing';
    case 'phase_done':
      return k.signal === 'phase' && k.phaseRef === event.phaseRef;
    case 'manual':
      return true;
  }
};

// ---------- Warnings, never blocks ----------

/** Invoices of a këst above the këst, or of a contract above the contract. */
export const overInvoicedCents = (
  limitCents: Cents,
  invoicedCents: Cents,
): Cents => Math.max(0, invoicedCents - limitCents);
