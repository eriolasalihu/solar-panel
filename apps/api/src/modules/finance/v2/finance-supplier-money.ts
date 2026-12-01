import {
  FinanceBillStatus,
  FinanceCreditDirection,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import {
  BillStatus,
  SupplierBillIn,
  SupplierCreditNoteIn,
  SupplierMoney,
  supplierMoney,
  SupplierPaymentIn,
  toCents,
} from './engine';
import { isoDay } from './finance-v2.money';

// Debt per supplier (spec 6.3), loaded once and handed to the engine. The
// bills page, Furnitorët and Pasqyra all read it from here, so the numbers
// agree everywhere.

/** The engine's bill status of a row: cancelled first, then the stored one. */
export const billStatusKey = (b: {
  status: FinanceBillStatus;
  cancelledAt: Date | null;
}): BillStatus =>
  b.cancelledAt ? 'e_anuluar' : (b.status.toLowerCase() as BillStatus);

export interface SupplierInputs {
  bills: (SupplierBillIn & { supplierNo: string })[];
  creditNotes: (SupplierCreditNoteIn & { number: string })[];
  payments: (SupplierPaymentIn & { source: string; note: string | null })[];
}

export interface SupplierMoneyRow extends SupplierMoney {
  supplierId: number;
  billsCount: number;
  creditNotesCount: number;
  paymentsCount: number;
  contestedCount: number;
  lastPaymentOn: string | null;
  lastPaymentCents: number | null;
}

/** Every money row of the given suppliers (all suppliers when omitted). */
export async function loadSupplierInputs(
  prisma: PrismaService | Prisma.TransactionClient,
  supplierIds?: number[],
): Promise<Map<number, SupplierInputs>> {
  const where = supplierIds ? { supplierId: { in: supplierIds } } : {};
  const [bills, notes, payments] = await Promise.all([
    prisma.financeBill.findMany({
      where: {
        ...where,
        supplierId: supplierIds ? { in: supplierIds } : { not: null },
      },
      orderBy: [{ issuedOn: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        supplierId: true,
        supplierNo: true,
        issuedOn: true,
        grossEur: true,
        status: true,
        cancelledAt: true,
      },
    }),
    prisma.financeCreditNote.findMany({
      where: {
        ...where,
        supplierId: supplierIds ? { in: supplierIds } : { not: null },
        direction: FinanceCreditDirection.FROM_SUPPLIER,
        cancelledAt: null,
      },
      orderBy: [{ issuedOn: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        supplierId: true,
        number: true,
        issuedOn: true,
        grossEur: true,
        billId: true,
      },
    }),
    prisma.financeSupplierPayment.findMany({
      where: { ...where, cancelledAt: null },
      orderBy: [{ paidOn: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        supplierId: true,
        paidOn: true,
        amountEur: true,
        source: true,
        note: true,
      },
    }),
  ]);
  const map = new Map<number, SupplierInputs>();
  const of = (id: number) => {
    let v = map.get(id);
    if (!v) {
      v = { bills: [], creditNotes: [], payments: [] };
      map.set(id, v);
    }
    return v;
  };
  for (const b of bills) {
    if (b.supplierId == null) continue;
    of(b.supplierId).bills.push({
      id: b.id,
      supplierNo: b.supplierNo,
      issuedOn: isoDay(b.issuedOn)!,
      grossCents: toCents(b.grossEur),
      status: billStatusKey(b),
    });
  }
  for (const c of notes) {
    if (c.supplierId == null) continue;
    of(c.supplierId).creditNotes.push({
      id: c.id,
      number: c.number,
      issuedOn: isoDay(c.issuedOn)!,
      grossCents: toCents(c.grossEur),
      billId: c.billId,
    });
  }
  for (const p of payments) {
    of(p.supplierId).payments.push({
      id: p.id,
      paidOn: isoDay(p.paidOn)!,
      amountCents: toCents(p.amountEur),
      source: p.source,
      note: p.note,
    });
  }
  return map;
}

export const supplierMoneyRow = (
  supplierId: number,
  inputs: SupplierInputs | undefined,
): SupplierMoneyRow => {
  const i = inputs ?? { bills: [], creditNotes: [], payments: [] };
  const m = supplierMoney(i.bills, i.creditNotes, i.payments);
  const live = i.bills.filter((b) => b.status !== 'e_anuluar');
  const last = [...i.payments].sort((a, b) =>
    b.paidOn.localeCompare(a.paidOn),
  )[0];
  return {
    ...m,
    supplierId,
    billsCount: live.length,
    creditNotesCount: i.creditNotes.length,
    paymentsCount: i.payments.length,
    contestedCount: live.filter(
      (b) => b.status === 'kontestuar' || b.status === 'pritet_note',
    ).length,
    lastPaymentOn: last?.paidOn ?? null,
    lastPaymentCents: last?.amountCents ?? null,
  };
};

/** Σ over suppliers: debt (positive balances), contested, advances given. */
export const supplierTotals = (rows: readonly SupplierMoneyRow[]) => ({
  debtCents: rows.reduce((a, r) => a + Math.max(0, r.balanceCents), 0),
  debtSuppliers: rows.filter((r) => r.balanceCents > 0).length,
  contestedCents: rows.reduce((a, r) => a + r.contestedCents, 0),
  contestedCount: rows.reduce((a, r) => a + r.contestedCount, 0),
  advanceCents: rows.reduce((a, r) => a + Math.max(0, -r.balanceCents), 0),
  advanceSuppliers: rows.filter((r) => r.balanceCents < 0).length,
});
