// The numbers on Pasqyra and on the tab cards (spec 6.8).

import {
  InstallmentMoney,
  installmentStatus,
  InvoiceMoney,
  invoiceLeft,
} from './money-in';
import { Cents, sumBy } from './money';
import { SupplierMoney } from './money-out';

export interface TotalsInput {
  accountBalancesCents: readonly Cents[];
  /** Every client invoice, with or without a këst. */
  invoices: readonly InvoiceMoney[];
  contracts: readonly {
    /** Contract gross with annexes. */
    grossWithAnnexesCents: Cents;
    installments: readonly InstallmentMoney[];
  }[];
  suppliers: readonly Pick<SupplierMoney, 'balanceCents' | 'contestedCents'>[];
  /** "Financuar nga ACE" of each project. */
  financedByAceCents: readonly Cents[];
}

export interface Totals {
  bankCents: Cents;
  invoicedGrossCents: Cents;
  collectedGrossCents: Cents;
  toCollectCents: Cents;
  /** Këste `gati`: waiting for an owner's "Faturo". */
  readyToInvoiceCents: Cents;
  /** Këste `per_faturim`: "te Erza". */
  invoiceRequestedCents: Cents;
  notInvoicedCents: Cents;
  supplierDebtCents: Cents;
  contestedCents: Cents;
  advanceGivenCents: Cents;
  /** Only projects ACE is financing; a covered project adds nothing. */
  financedByAceCents: Cents;
}

export const totals = (t: TotalsInput): Totals => {
  const live = t.invoices.filter((i) => !i.cancelled);
  const installments = t.contracts.flatMap((c) => c.installments);
  const byStatus = (s: string) =>
    sumBy(
      installments.filter((k) => installmentStatus(k) === s),
      (k) => k.amountGrossCents,
    );
  return {
    bankCents: t.accountBalancesCents.reduce((a, b) => a + b, 0),
    invoicedGrossCents: sumBy(live, (i) => i.grossCents - i.creditNotesCents),
    collectedGrossCents: sumBy(live, (i) => i.receivedCents),
    toCollectCents: sumBy(live, invoiceLeft),
    readyToInvoiceCents: byStatus('gati'),
    invoiceRequestedCents: byStatus('per_faturim'),
    notInvoicedCents:
      sumBy(t.contracts, (c) => c.grossWithAnnexesCents) -
      sumBy(installments, (k) => k.invoicedGrossCents),
    supplierDebtCents: sumBy(t.suppliers, (s) => Math.max(0, s.balanceCents)),
    contestedCents: sumBy(t.suppliers, (s) => s.contestedCents),
    advanceGivenCents: sumBy(t.suppliers, (s) => Math.max(0, -s.balanceCents)),
    financedByAceCents: t.financedByAceCents.reduce(
      (a, b) => a + Math.max(0, b),
      0,
    ),
  };
};
