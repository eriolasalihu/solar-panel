import { Injectable } from '@nestjs/common';
import {
  ChecklistState,
  DealOutcome,
  FinanceContractType,
  FinanceInstallmentWorkflow,
  Prisma,
  FinanceBillStatus,
  ProjectStage,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { kosovoDay } from '../../../common/kosovo-time';
import { addDays, invoiceLeft, totals, toCents } from './engine';
import { FinanceBankService } from './finance-bank.service';
import { FinanceContractsService } from './finance-contracts.service';
import { FinanceLoansService } from './finance-loans.service';
import { FinanceProjectsService } from './finance-projects.service';
import {
  invoiceWithPayments,
  isoDay,
  toInvoiceMoney,
} from './finance-v2.money';
import { waitingBucket } from './finance-invoices.service';
import {
  loadSupplierInputs,
  supplierMoneyRow,
  supplierTotals,
} from './finance-supplier-money';

/** Stages from which a project must have its client contract (decision 5). */
const CONTRACT_STAGES: ProjectStage[] = [
  ProjectStage.MATERIAL,
  ProjectStage.INSTALLATION,
  ProjectStage.HANDOVER,
];
/** Checklist step "2.2 Kontrata". */
const CONTRACT_STEP = '2.2';

const BUCKETS = ['0_30', '31_60', '61_90', 'over_90'] as const;

@Injectable()
export class FinanceOverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contracts: FinanceContractsService,
    private readonly bank: FinanceBankService,
    private readonly loans: FinanceLoansService,
    private readonly projects: FinanceProjectsService,
  ) {}

  private today() {
    return kosovoDay(new Date());
  }

  private async clientContracts() {
    return (await this.contracts.list(FinanceContractType.CLIENT)).filter(
      (c) => c.project != null,
    );
  }

  private async allInvoices() {
    return this.prisma.invoice.findMany({
      include: {
        ...invoiceWithPayments,
        partner: { select: { id: true, name: true } },
        project: {
          select: {
            id: true,
            title: true,
            partner: { select: { id: true, name: true } },
          },
        },
      },
    });
  }

  /** Pasqyra (8.1): money cards, projects × këste, decisions, deadlines. */
  async overview() {
    const today = this.today();
    const [contracts, invoices, supplierInputs, contestedBills] =
      await Promise.all([
        this.clientContracts(),
        this.allInvoices(),
        loadSupplierInputs(this.prisma),
        this.prisma.financeBill.findMany({
          where: { cancelledAt: null, status: FinanceBillStatus.KONTESTUAR },
          orderBy: { issuedOn: 'asc' },
          select: {
            id: true,
            supplierNo: true,
            grossEur: true,
            noteAt: true,
            createdAt: true,
            supplier: { select: { id: true, name: true } },
            checks: {
              where: { result: 'OVER_TOLERANCE' },
              select: { differenceEur: true },
            },
          },
        }),
      ]);
    const suppliers = supplierTotals(
      [...supplierInputs.entries()].map(([id, i]) => supplierMoneyRow(id, i)),
    );
    // Phase 4: cost from Stoku and tagged bills, per project (6.5).
    const projectMoney = await this.projects.moneyOf(
      contracts.map((c) => c.project!.id),
    );
    const t = totals({
      accountBalancesCents: [],
      invoices: invoices.map(toInvoiceMoney),
      contracts: contracts.map((c) => ({
        grossWithAnnexesCents: c.grossWithAnnexesCents,
        installments: c.installments,
      })),
      suppliers: [],
      financedByAceCents: [...projectMoney.values()].map(
        (m) => m.financedByAceCents,
      ),
    });
    const openInvoices = invoices.filter(
      (i) => invoiceLeft(toInvoiceMoney(i)) > 0,
    );

    const grid = contracts.map((c) => ({
      contractId: c.id,
      contractNumber: c.number,
      project: c.project,
      client: c.partner,
      installments: c.installments.map((k) => ({
        id: k.id,
        no: k.no,
        label: k.label,
        shareBp: k.shareBp,
        amountGrossCents: k.amountGrossCents,
        status: k.status,
        expectedOn: k.expectedOn,
      })),
      contractCents: c.grossWithAnnexesCents,
      invoicedCents: c.invoicedCents,
      collectedCents: c.receivedCents,
      leftCents: c.grossWithAnnexesCents - c.receivedCents,
      financedByAceCents:
        projectMoney.get(c.project!.id)?.financedByAceCents ?? null,
    }));
    const other = invoices
      .filter((i) => i.installmentId == null && i.cancelledAt == null)
      .map(toInvoiceMoney);
    const otherSales = {
      invoicedCents: other.reduce(
        (a, i) => a + i.grossCents - i.creditNotesCents,
        0,
      ),
      collectedCents: other.reduce((a, i) => a + i.receivedCents, 0),
      leftCents: other.reduce((a, i) => a + invoiceLeft(i), 0),
    };
    const sum = (pick: (r: (typeof grid)[number]) => number) =>
      grid.reduce((a, r) => a + pick(r), 0);

    const decisions: (
      | {
          kind: 'faturo';
          installmentId: number;
          contractId: number;
          label: string;
          project: { id: number; title: string; code: string | null } | null;
          amountCents: number;
          readyAt: Date | null;
          readySource: string | null;
        }
      | {
          kind: 'contested_bill';
          billId: number;
          supplierNo: string;
          supplier: { id: number; name: string } | null;
          amountCents: number;
          differenceCents: number;
          since: Date;
        }
    )[] = [
      ...contestedBills.map((b) => ({
        kind: 'contested_bill' as const,
        billId: b.id,
        supplierNo: b.supplierNo,
        supplier: b.supplier,
        amountCents: toCents(b.grossEur),
        differenceCents: b.checks.reduce(
          (a, c) => a + (c.differenceEur ? toCents(c.differenceEur) : 0),
          0,
        ),
        since: b.noteAt ?? b.createdAt,
      })),
      ...contracts.flatMap((c) =>
        c.installments
          .filter((k) => k.status === 'gati')
          .map((k) => ({
            kind: 'faturo' as const,
            installmentId: k.id,
            contractId: c.id,
            label: k.label,
            project: c.project,
            amountCents: k.leftCents,
            readyAt: k.readyAt,
            readySource: k.readySource,
          })),
      ),
    ];

    const horizon = addDays(today, 30);
    const [bankInfo, loans] = await Promise.all([
      this.bank.accounts(),
      this.loans.loans(),
    ]);
    const deadlines = [
      ...contracts.flatMap((c) =>
        c.installments
          .filter(
            (k) =>
              k.expectedOn &&
              k.expectedOn >= today &&
              k.expectedOn <= horizon &&
              k.status !== 'paguar',
          )
          .map((k) => ({
            kind: 'expected' as const,
            on: k.expectedOn as string,
            title: `${k.label} · ${c.project?.title ?? ''}`,
            amountCents: k.leftCents,
          })),
      ),
      ...(await this.endingContracts(today, horizon)),
      ...loans
        .filter((l) => l.next && l.next.dueOn <= horizon)
        .map((l) => ({
          kind: 'loan' as const,
          on: l.next!.dueOn,
          title: `Kësti i kredisë · ${l.bank}`,
          amountCents: l.next!.paymentCents as number | null,
        })),
      ...(
        await this.prisma.financeTaxDeadline.findMany({
          where: {
            status: 'OPEN',
            dueOn: {
              gte: new Date(`${addDays(today, -7)}T00:00:00Z`),
              lte: new Date(`${horizon}T00:00:00Z`),
            },
          },
          orderBy: { dueOn: 'asc' },
        })
      ).map((t) => ({
        kind: 'tax' as const,
        on: isoDay(t.dueOn)!,
        title: t.label,
        amountCents: null as number | null,
      })),
    ].sort((a, b) => a.on.localeCompare(b.on));

    return {
      today,
      cards: {
        /** Σ balances from the bank import; null before the first one. */
        bank: bankInfo.dataUntil
          ? {
              cents: bankInfo.totalCents,
              dataUntil: bankInfo.dataUntil,
              stale: bankInfo.accounts.some((a) => a.lines > 0 && a.stale),
              unlinked: bankInfo.unlinked,
            }
          : null,
        /** "Kësti i ardhshëm i kredisë" (6.8). */
        loan: loans.find((l) => l.next)
          ? {
              loanId: loans.find((l) => l.next)!.id,
              bank: loans.find((l) => l.next)!.bank,
              dueOn: loans.find((l) => l.next)!.next!.dueOn,
              cents: loans.find((l) => l.next)!.next!.paymentCents,
              leftCents: loans.reduce((a, l) => a + l.leftToPayCents, 0),
            }
          : null,
        toCollect: { cents: t.toCollectCents, invoices: openInvoices.length },
        /** Spec 6.3: positive balances; contested and advances apart. */
        supplierDebt: {
          cents: suppliers.debtCents,
          suppliers: suppliers.debtSuppliers,
          contestedCents: suppliers.contestedCents,
          advanceCents: suppliers.advanceCents,
        },
        readyToInvoice: {
          cents: t.readyToInvoiceCents,
          withErzaCents: t.invoiceRequestedCents,
        },
      },
      grid: {
        rows: grid,
        otherSales,
        totals: {
          contractCents: sum((r) => r.contractCents),
          invoicedCents: sum((r) => r.invoicedCents) + otherSales.invoicedCents,
          collectedCents:
            sum((r) => r.collectedCents) + otherSales.collectedCents,
          leftCents: sum((r) => r.leftCents) + otherSales.leftCents,
          /** Only projects ACE is financing count (spec 6.5). */
          financedByAceCents: t.financedByAceCents,
        },
      },
      decisions,
      deadlines,
    };
  }

  private async endingContracts(today: string, horizon: string) {
    const rows = await this.prisma.financeContract.findMany({
      where: {
        cancelledAt: null,
        endsOn: {
          gte: new Date(`${today}T00:00:00Z`),
          lte: new Date(`${horizon}T00:00:00Z`),
        },
      },
      select: {
        number: true,
        endsOn: true,
        partner: { select: { name: true } },
        supplier: { select: { name: true } },
      },
    });
    return rows.map((c) => ({
      kind: 'contract_ends' as const,
      on: isoDay(c.endsOn) as string,
      title: `Skadon kontrata ${c.number} · ${c.partner?.name ?? c.supplier?.name ?? ''}`,
      amountCents: null as number | null,
    }));
  }

  /** Faturat e klientëve (8.2): cards, chart by month, "Sa kohë presin", banner. */
  async clientInvoicesSummary(year?: number) {
    const today = this.today();
    const y = year ?? Number(today.slice(0, 4));
    const [contracts, invoices, receipts] = await Promise.all([
      this.clientContracts(),
      this.allInvoices(),
      this.prisma.payment.findMany({
        where: { cancelledAt: null },
        select: { amountEur: true, paidAt: true },
      }),
    ]);
    const live = invoices.filter((i) => i.cancelledAt == null);
    const inYear = (d: Date) => d.getUTCFullYear() === y;
    const t = totals({
      accountBalancesCents: [],
      invoices: invoices.map(toInvoiceMoney),
      contracts: contracts.map((c) => ({
        grossWithAnnexesCents: c.grossWithAnnexesCents,
        installments: c.installments,
      })),
      suppliers: [],
      financedByAceCents: [],
    });

    // Last 12 months, oldest first.
    const months: {
      month: string;
      invoicedCents: number;
      collectedCents: number;
    }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(
        Date.UTC(
          Number(today.slice(0, 4)),
          Number(today.slice(5, 7)) - 1 - i,
          1,
        ),
      );
      months.push({
        month: d.toISOString().slice(0, 7),
        invoicedCents: 0,
        collectedCents: 0,
      });
    }
    const byMonth = new Map(months.map((m) => [m.month, m]));
    for (const i of live) {
      const m = byMonth.get(i.issuedAt.toISOString().slice(0, 7));
      if (m) m.invoicedCents += toCents(i.amountEur);
    }
    for (const p of receipts) {
      const m = byMonth.get(p.paidAt.toISOString().slice(0, 7));
      if (m) m.collectedCents += toCents(p.amountEur);
    }

    const waiting = Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<
      (typeof BUCKETS)[number],
      number
    >;
    for (const i of live) {
      const left = invoiceLeft(toInvoiceMoney(i));
      if (left > 0)
        waiting[waitingBucket(isoDay(i.issuedAt) as string, today)] += left;
    }

    const banner = contracts.flatMap((c) =>
      c.installments
        .filter((k) => k.status === 'gati' || k.status === 'per_faturim')
        .map((k) => ({
          installmentId: k.id,
          contractId: c.id,
          status: k.status,
          label: k.label,
          project: c.project,
          client: c.partner,
          amountCents: k.amountGrossCents - k.invoicedGrossCents,
          invoiceRequestedAt: k.invoiceRequestedAt,
        })),
    );

    return {
      year: y,
      cards: {
        invoicedCents: live
          .filter((i) => inYear(i.issuedAt))
          .reduce((a, i) => a + toCents(i.amountEur), 0),
        collectedCents: receipts
          .filter((p) => inYear(p.paidAt))
          .reduce((a, p) => a + toCents(p.amountEur), 0),
        toCollectCents: t.toCollectCents,
        openInvoices: live.filter((i) => invoiceLeft(toInvoiceMoney(i)) > 0)
          .length,
        notInvoicedCents: t.notInvoicedCents,
        notInvoicedInstallments: contracts.reduce(
          (a, c) =>
            a +
            c.installments.filter(
              (k) => k.invoicedGrossCents < k.amountGrossCents,
            ).length,
          0,
        ),
      },
      months,
      waiting,
      banner,
    };
  }

  /**
   * Decision 5: projects that need a client contract and have none. A
   * project needs one once checklist 2.2 Kontrata is ticked or it reached
   * MATERIAL (lost projects are left out).
   */
  async projectsWithoutContract() {
    const rows = await this.prisma.project.findMany({
      where: {
        outcome: { not: DealOutcome.LOST },
        financeContracts: {
          none: { cancelledAt: null, type: FinanceContractType.CLIENT },
        },
        OR: [
          { stage: { in: CONTRACT_STAGES } },
          {
            checklistItems: {
              some: { code: CONTRACT_STEP, state: ChecklistState.DONE },
            },
          },
        ],
      },
      select: {
        id: true,
        title: true,
        code: true,
        stage: true,
        partnerId: true,
        partner: { select: { name: true } },
        checklistItems: {
          where: { code: CONTRACT_STEP, state: ChecklistState.DONE },
          select: { doneAt: true },
          take: 1,
        },
      },
      orderBy: { id: 'asc' },
    });
    return rows.map((p) => ({
      projectId: p.id,
      title: p.title,
      code: p.code,
      stage: p.stage,
      partnerId: p.partnerId,
      partnerName: p.partner.name,
      contractTickedAt: p.checklistItems[0]?.doneAt ?? null,
    }));
  }

  /**
   * Sot (decisions 5 and 9), computed, never stored: one item per këst an
   * owner sent to Erza until an invoice is saved on it, and one per project
   * that needs its client contract until the contract is saved.
   */
  async sotTasks() {
    const [rows, noContract] = await Promise.all([
      this.prisma.financeInstallment.findMany({
        where: {
          cancelledAt: null,
          workflow: FinanceInstallmentWorkflow.PER_FATURIM,
          contract: { cancelledAt: null },
          invoices: { none: { cancelledAt: null } },
        },
        include: {
          contract: {
            select: {
              id: true,
              number: true,
              project: { select: { id: true, title: true } },
            },
          },
        },
        orderBy: { invoiceRequestedAt: 'asc' },
      }),
      this.projectsWithoutContract(),
    ]);
    return [
      ...rows.map((k) => ({
        key: `faturo:${k.id}`,
        kind: 'faturo' as const,
        installmentId: k.id,
        contractId: k.contract.id,
        projectId: k.contract.project?.id ?? null,
        title: `Lësho faturën në Pro-Data: ${k.contract.project?.title ?? k.contract.number} · ${k.label}`,
        amountCents: toCents(k.amountGrossEur) as number | null,
        since: k.invoiceRequestedAt,
        link: `/finance/kontratat/${k.contract.id}`,
      })),
      ...noContract.map((p) => ({
        key: `contract:${p.projectId}`,
        kind: 'contract' as const,
        installmentId: null,
        contractId: null,
        projectId: p.projectId,
        title: `Shto kontratën e klientit: ${p.title}`,
        amountCents: null,
        since: p.contractTickedAt,
        link: `/finance?tab=kontratat&projekt=${p.projectId}`,
      })),
    ];
  }
}

export type FinanceOverview = Prisma.PromiseReturnType<
  FinanceOverviewService['overview']
>;
