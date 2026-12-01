// Money out (spec 6.2, 6.3): the bill check, debt per supplier and the
// supplier's ledger card with its display-only "Mbuluar" marks.

import { IsoDate } from './dates';
import { BasisPoints, Cents, ratioBp, sumBy } from './money';

// ---------- Bill check (6.2 step 3) ----------

export interface Tolerance {
  toleranceBp: BasisPoints; // default 200 = 2%
  toleranceMinCents: Cents; // default 5000 = €50
}

export type ComparedWith =
  'proforma' | 'contract' | 'stock_receipt' | 'last_price' | 'none';

/** What a bill line can be compared with. Missing sources are left out. */
export interface LineReferences {
  /** Price (and maybe quantity) from a proforma or a supplier contract. */
  agreed?: {
    source: 'proforma' | 'contract';
    ref: string;
    unitPriceCents: number;
    qty?: number;
  };
  /** Quantity received in Stoku from this supplier. */
  received?: { ref: string; qty: number };
  /** Unit price on the supplier's previous bill for the same item. */
  lastPrice?: { ref: string; unitPriceCents: number };
}

export interface BillLineIn {
  qty: number;
  unitPriceCents: number;
  references: LineReferences;
}

/** One row of `bill_checks`: one comparison made. */
export interface CheckRow {
  comparedWith: ComparedWith;
  ref: string | null;
  expected: number | null;
  found: number | null;
  /** What this row compares: a quantity or a unit price (null: nothing). */
  measure?: 'qty' | 'unit_price' | null;
  /**
   * This comparison's part of the line's difference. The rows that set the
   * expected price and quantity add up exactly to the line's difference;
   * another row (an agreed quantity when a receipt exists) is shown for
   * information and is not part of that sum.
   */
  differenceCents?: Cents;
  /** True for the rows that set the expected price or quantity. */
  governing?: boolean;
}

export interface LineResult {
  checks: CheckRow[];
  /** Billed amount less the expected amount (positive = ACE pays more). */
  differenceCents: Cents;
  differenceBp: BasisPoints;
  /** What the line should have cost (expected quantity × price). */
  expectedCents?: Cents;
  result: 'ok' | 'over_tolerance';
  /** False when nothing existed to compare with. */
  checked: boolean;
}

/** Above both thresholds. Only a difference against ACE counts. */
export const overTolerance = (
  differenceCents: Cents,
  differenceBp: BasisPoints,
  t: Tolerance,
): boolean =>
  differenceCents > t.toleranceMinCents && differenceBp > t.toleranceBp;

/**
 * Compares one line with whatever exists. The expected amount takes the
 * agreed price (else the last price, else the billed one) times the received
 * quantity (else the agreed one, else the billed one), so a line that is both
 * dearer and short is not counted twice.
 */
export const checkLine = (line: BillLineIn, t: Tolerance): LineResult => {
  const { agreed, received, lastPrice } = line.references;
  const checks: CheckRow[] = [];
  if (agreed) {
    checks.push({
      comparedWith: agreed.source,
      ref: agreed.ref,
      expected: agreed.unitPriceCents,
      found: line.unitPriceCents,
      measure: 'unit_price',
    });
    if (agreed.qty != null)
      checks.push({
        comparedWith: agreed.source,
        ref: agreed.ref,
        expected: agreed.qty,
        found: line.qty,
        measure: 'qty',
      });
  }
  if (received)
    checks.push({
      comparedWith: 'stock_receipt',
      ref: received.ref,
      expected: received.qty,
      found: line.qty,
      measure: 'qty',
    });
  if (!agreed && lastPrice)
    checks.push({
      comparedWith: 'last_price',
      ref: lastPrice.ref,
      expected: lastPrice.unitPriceCents,
      found: line.unitPriceCents,
      measure: 'unit_price',
    });
  if (checks.length === 0) {
    return {
      checks: [
        { comparedWith: 'none', ref: null, expected: null, found: null },
      ],
      differenceCents: 0,
      differenceBp: 0,
      result: 'ok',
      checked: false,
    };
  }
  const expectedPrice =
    agreed?.unitPriceCents ?? lastPrice?.unitPriceCents ?? line.unitPriceCents;
  const expectedQty = received?.qty ?? agreed?.qty ?? line.qty;
  const billed = Math.round(line.qty * line.unitPriceCents);
  const expected = Math.round(expectedQty * expectedPrice);
  const differenceCents = billed - expected;
  const differenceBp = ratioBp(differenceCents, expected);
  // Split the difference over the rows: quantity part at the billed price,
  // the price part takes the rest (so the parts add up to the cent).
  const priceRow = checks.find(
    (c) =>
      c.measure === 'unit_price' &&
      c.comparedWith === (agreed ? agreed.source : 'last_price'),
  );
  const qtyRow = received
    ? checks.find((c) => c.comparedWith === 'stock_receipt')
    : agreed?.qty != null
      ? checks.find(
          (c) => c.measure === 'qty' && c.comparedWith === agreed.source,
        )
      : undefined;
  for (const c of checks) {
    c.governing = c === priceRow || c === qtyRow;
    c.differenceCents =
      c.measure === 'qty'
        ? Math.round(((c.found ?? 0) - (c.expected ?? 0)) * line.unitPriceCents)
        : Math.round(((c.found ?? 0) - (c.expected ?? 0)) * expectedQty);
  }
  if (priceRow)
    priceRow.differenceCents = differenceCents - (qtyRow?.differenceCents ?? 0);
  else if (qtyRow) qtyRow.differenceCents = differenceCents;
  return {
    checks,
    differenceCents,
    differenceBp,
    expectedCents: expected,
    result: overTolerance(differenceCents, differenceBp, t)
      ? 'over_tolerance'
      : 'ok',
    checked: true,
  };
};

export interface BillCheck {
  lines: LineResult[];
  /** Σ differences of the lines over tolerance, net. */
  differenceNetCents: Cents;
  status: 'ne_rregull' | 'kontestuar';
}

export const checkBill = (
  lines: readonly BillLineIn[],
  t: Tolerance,
): BillCheck => {
  const results = lines.map((l) => checkLine(l, t));
  const over = results.filter((r) => r.result === 'over_tolerance');
  return {
    lines: results,
    differenceNetCents: sumBy(over, (r) => r.differenceCents),
    status: over.length > 0 ? 'kontestuar' : 'ne_rregull',
  };
};

/** Bill arithmetic (7.1): net + vat = gross within a cent, lines add up to net. */
export const billArithmeticOk = (b: {
  netCents: Cents;
  vatCents: Cents;
  grossCents: Cents;
  lineNetsCents?: Cents[];
}): { totals: boolean; lines: boolean } => ({
  totals: Math.abs(b.netCents + b.vatCents - b.grossCents) <= 1,
  lines:
    b.lineNetsCents == null ||
    b.lineNetsCents.length === 0 ||
    Math.abs(b.lineNetsCents.reduce((a, c) => a + c, 0) - b.netCents) <= 1,
});

// ---------- Bill statuses ----------

export type BillStatus =
  | 'e_re'
  | 'ne_kontroll'
  | 'ne_rregull'
  | 'kontestuar'
  | 'pranuar_me_diference'
  | 'pritet_note'
  | 'mbyllur_me_note'
  | 'e_anuluar';

/** Statuses whose bill counts as contested in the debt (6.3). */
export const CONTESTED_STATUSES: readonly BillStatus[] = [
  'kontestuar',
  'pritet_note',
];

// ---------- Debt to a supplier (6.3) ----------

export type SupplierState = 'borxh' | 'barazuar' | 'avans_i_dhene';

export interface SupplierBillIn {
  id: string | number;
  issuedOn: IsoDate;
  grossCents: Cents;
  status: BillStatus;
}

export interface SupplierCreditNoteIn {
  /** Carried to the ledger row; not used in the arithmetic. */
  id?: string | number;
  issuedOn: IsoDate;
  grossCents: Cents;
  billId: string | number | null;
}

export interface SupplierPaymentIn {
  /** Carried to the ledger row; not used in the arithmetic. */
  id?: string | number;
  paidOn: IsoDate;
  amountCents: Cents;
}

export interface SupplierMoney {
  billsCents: Cents;
  creditNotesCents: Cents;
  paymentsCents: Cents;
  balanceCents: Cents;
  contestedCents: Cents;
  state: SupplierState;
}

const liveBills = (bills: readonly SupplierBillIn[]) =>
  bills.filter((b) => b.status !== 'e_anuluar');

export const supplierMoney = (
  bills: readonly SupplierBillIn[],
  creditNotes: readonly SupplierCreditNoteIn[],
  payments: readonly SupplierPaymentIn[],
): SupplierMoney => {
  const live = liveBills(bills);
  const billsCents = sumBy(live, (b) => b.grossCents);
  const creditNotesCents = sumBy(creditNotes, (c) => c.grossCents);
  const paymentsCents = sumBy(payments, (p) => p.amountCents);
  const balanceCents = billsCents - creditNotesCents - paymentsCents;
  return {
    billsCents,
    creditNotesCents,
    paymentsCents,
    balanceCents,
    contestedCents: sumBy(
      live.filter((b) => CONTESTED_STATUSES.includes(b.status)),
      (b) => b.grossCents,
    ),
    state: supplierState(balanceCents),
  };
};

export const supplierState = (balanceCents: Cents): SupplierState =>
  balanceCents > 0 ? 'borxh' : balanceCents < 0 ? 'avans_i_dhene' : 'barazuar';

// ---------- Ledger card and "Mbuluar" (display only, never stored) ----------

export type Covered =
  | { kind: 'full' }
  | { kind: 'part'; cents: Cents }
  | { kind: 'none' }
  | { kind: 'contested' };

export type LedgerRow =
  | {
      kind: 'bill';
      date: IsoDate;
      amountCents: Cents;
      balanceAfterCents: Cents;
      billId: string | number;
      covered: Covered;
    }
  | {
      kind: 'credit_note';
      date: IsoDate;
      amountCents: Cents;
      balanceAfterCents: Cents;
      id?: string | number;
    }
  | {
      kind: 'payment';
      date: IsoDate;
      amountCents: Cents;
      balanceAfterCents: Cents;
      id?: string | number;
    };

/**
 * Every bill, credit note and payment by date with a running balance.
 * Payments are spread over the bills oldest first, skipping contested ones;
 * a credit note first lowers its own bill. Recalculated on every read.
 */
/** Numbers by value, anything else as text: a stable tie-break. */
const byId = (a: string | number, b: string | number) =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b));

export const supplierLedger = (
  bills: readonly SupplierBillIn[],
  creditNotes: readonly SupplierCreditNoteIn[],
  payments: readonly SupplierPaymentIn[],
): LedgerRow[] => {
  // Oldest first; bills of the same day in the order they were entered,
  // so a payment always covers the same bill (the "Mbuluar" mark).
  const live = [...liveBills(bills)].sort(
    (a, b) => a.issuedOn.localeCompare(b.issuedOn) || byId(a.id, b.id),
  );
  const owed = new Map<string | number, Cents>(
    live.map((b) => [b.id, b.grossCents]),
  );
  let pool = sumBy(payments, (p) => p.amountCents);
  for (const c of creditNotes) {
    if (c.billId != null && owed.has(c.billId)) {
      owed.set(c.billId, Math.max(0, (owed.get(c.billId) ?? 0) - c.grossCents));
    } else {
      pool += c.grossCents;
    }
  }
  const covered = new Map<string | number, Covered>();
  for (const b of live) {
    if (CONTESTED_STATUSES.includes(b.status)) {
      covered.set(b.id, { kind: 'contested' });
      continue;
    }
    const need = owed.get(b.id) ?? 0;
    const take = Math.min(need, pool);
    pool -= take;
    covered.set(
      b.id,
      take >= need
        ? { kind: 'full' }
        : take > 0
          ? { kind: 'part', cents: take }
          : { kind: 'none' },
    );
  }

  type Entry = {
    date: IsoDate;
    order: number;
    make: (balance: Cents) => LedgerRow;
    delta: Cents;
  };
  const entries: Entry[] = [
    ...live.map((b): Entry => ({
      date: b.issuedOn,
      order: 0,
      delta: b.grossCents,
      make: (bal) => ({
        kind: 'bill',
        date: b.issuedOn,
        amountCents: b.grossCents,
        balanceAfterCents: bal,
        billId: b.id,
        covered: covered.get(b.id) ?? { kind: 'none' },
      }),
    })),
    ...creditNotes.map((c): Entry => ({
      date: c.issuedOn,
      order: 1,
      delta: -c.grossCents,
      make: (bal) => ({
        kind: 'credit_note',
        date: c.issuedOn,
        amountCents: c.grossCents,
        balanceAfterCents: bal,
        ...(c.id != null && { id: c.id }),
      }),
    })),
    ...payments.map((p): Entry => ({
      date: p.paidOn,
      order: 2,
      delta: -p.amountCents,
      make: (bal) => ({
        kind: 'payment',
        date: p.paidOn,
        amountCents: p.amountCents,
        balanceAfterCents: bal,
        ...(p.id != null && { id: p.id }),
      }),
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);

  let balance = 0;
  return entries.map((e) => {
    balance += e.delta;
    return e.make(balance);
  });
};
