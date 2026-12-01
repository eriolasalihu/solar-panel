import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import {
  FinanceBillTag,
  FinanceContractStatus,
  FinanceContractType,
  ProductCategory,
  ShipmentStatus,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import {
  invoicingBehindWork,
  netFromGross,
  projectMoney,
  supplierLedger,
  toCents,
} from './engine';
import { loadSupplierInputs } from './finance-supplier-money';
import { FinanceContractsService } from './finance-contracts.service';
import { FinanceSettingsService } from './finance-settings.service';
import {
  FinanceRole,
  financeCan,
  financeRolesOf,
  FinanceUser,
} from './finance-v2.access';
import {
  invoiceWithPayments,
  isoDay,
  toInvoiceMoney,
} from './finance-v2.money';

// What a project costs and earns (spec 6.5, 8.12): material from Stoku,
// work from bills tagged to the project, the Kalkulo budget, and what the
// client was invoiced and paid. Costs are shown as billed, never as paid.

/** Kalkulo's material keys and the product categories they budget. */
const BUDGET_KEYS = {
  panels: { label: 'Panele', categories: [ProductCategory.PANEL] },
  inverter: { label: 'Inverterë', categories: [ProductCategory.INVERTER] },
  cable: { label: 'Material elektrik', categories: [ProductCategory.CABLE] },
  mounting: { label: 'Konstruksion', categories: [ProductCategory.MOUNTING] },
} as const;
type BudgetKey = keyof typeof BUDGET_KEYS;

/** Paratë warning: Terreni progress this many points above invoiced %. */
const BEHIND_POINTS = 15;

interface CalcResult {
  materials?: Partial<Record<BudgetKey | 'total', number>>;
  labourEur?: number;
}

const eurToCents = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 100) : 0;

export type ProjectMoneyRow = ReturnType<typeof projectMoney> & {
  budgetCents: number | null;
  materialCents: number;
  workCents: number;
  contractNetCents: number;
};

export interface MaterialRow {
  productId: number;
  name: string;
  category: ProductCategory;
  unit: string;
  qty: number;
  unitCostCents: number;
  /** Where the unit cost came from: the latest bill line, or the catalogue. */
  costFrom: 'fatura' | 'katalogu';
  cents: number;
}

@Injectable()
export class FinanceProjectsService {
  private readonly log = new Logger(FinanceProjectsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly contracts: FinanceContractsService,
    private readonly settings: FinanceSettingsService,
    private readonly moduleRef: ModuleRef,
  ) {}

  // ---------- Rights (decision 10) ----------

  /** Owners and Erza see every project; an engineer only the projects
   *  where they are a Terreni member or the project's manager. */
  async canSeeProject(user: FinanceUser, projectId: number) {
    if (financeCan(user, 'view')) return true;
    if (!financeRolesOf(user).includes(FinanceRole.ENGINEER)) return false;
    return (await this.engineerProjectIds(user.id)).has(projectId);
  }

  async engineerProjectIds(userId: number) {
    const [members, me] = await Promise.all([
      this.prisma.terreniMember.findMany({
        where: { userId },
        select: { projectId: true },
      }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { employeeId: true },
      }),
    ]);
    const managed = me?.employeeId
      ? await this.prisma.project.findMany({
          where: { managerId: me.employeeId },
          select: { id: true },
        })
      : [];
    return new Set([
      ...members.map((m) => m.projectId),
      ...managed.map((p) => p.id),
    ]);
  }

  // ---------- Inputs ----------

  /** Unit cost per product: the latest bill line, else the catalogue. */
  private async unitCosts(productIds: number[]) {
    const out = new Map<
      number,
      { cents: number; from: 'fatura' | 'katalogu' }
    >();
    if (productIds.length === 0) return out;
    const lines = await this.prisma.financeBillLine.findMany({
      where: {
        productId: { in: productIds },
        bill: { cancelledAt: null },
      },
      orderBy: [{ bill: { issuedOn: 'desc' } }, { id: 'desc' }],
      select: { productId: true, unitPriceEur: true },
    });
    for (const l of lines)
      if (l.productId != null && !out.has(l.productId))
        out.set(l.productId, {
          cents: Math.round(Number(l.unitPriceEur) * 100),
          from: 'fatura',
        });
    const missing = productIds.filter((id) => !out.has(id));
    if (missing.length) {
      const products = await this.prisma.product.findMany({
        where: { id: { in: missing } },
        select: { id: true, unitCost: true },
      });
      for (const p of products)
        out.set(p.id, { cents: toCents(p.unitCost), from: 'katalogu' });
    }
    return out;
  }

  /**
   * Material per project: stock issued to it (returns count back), plus
   * shipments sent straight to its site, which never enter the depot.
   */
  private async material(projectIds: number[]) {
    const [movements, siteShipments] = await Promise.all([
      this.prisma.stockMovement.groupBy({
        by: ['projectId', 'productId'],
        where: { projectId: { in: projectIds } },
        _sum: { quantity: true },
      }),
      this.prisma.shipmentLine.findMany({
        where: {
          shipment: {
            projectId: { in: projectIds },
            status: ShipmentStatus.RECEIVED,
          },
        },
        select: {
          productId: true,
          quantity: true,
          shipment: { select: { projectId: true } },
        },
      }),
    ]);
    const qty = new Map<number, Map<number, number>>();
    const add = (projectId: number, productId: number, q: number) => {
      const m = qty.get(projectId) ?? new Map<number, number>();
      m.set(productId, (m.get(productId) ?? 0) + q);
      qty.set(projectId, m);
    };
    for (const m of movements)
      if (m.projectId != null)
        add(m.projectId, m.productId, -(m._sum.quantity ?? 0));
    for (const l of siteShipments)
      if (l.shipment.projectId != null)
        add(l.shipment.projectId, l.productId, l.quantity);

    const productIds = [
      ...new Set([...qty.values()].flatMap((m) => [...m.keys()])),
    ];
    const [costs, products] = await Promise.all([
      this.unitCosts(productIds),
      this.prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true, category: true, unit: true },
      }),
    ]);
    const byId = new Map(products.map((p) => [p.id, p]));
    const out = new Map<number, MaterialRow[]>();
    for (const [projectId, m] of qty) {
      const rows: MaterialRow[] = [];
      for (const [productId, q] of m) {
        if (q <= 0) continue;
        const p = byId.get(productId);
        const c = costs.get(productId) ?? {
          cents: 0,
          from: 'katalogu' as const,
        };
        rows.push({
          productId,
          name: p?.name ?? `Produkti ${productId}`,
          category: p?.category ?? ProductCategory.OTHER,
          unit: p?.unit ?? 'PIECE',
          qty: q,
          unitCostCents: c.cents,
          costFrom: c.from,
          cents: Math.round(q * c.cents),
        });
      }
      rows.sort((a, b) => b.cents - a.cents);
      out.set(projectId, rows);
    }
    return out;
  }

  /** Bills tagged to the project, less their credit notes (net). */
  private async work(projectIds: number[]) {
    const bills = await this.prisma.financeBill.findMany({
      where: {
        projectId: { in: projectIds },
        tag: FinanceBillTag.PROJECT,
        cancelledAt: null,
      },
      orderBy: { issuedOn: 'asc' },
      select: {
        id: true,
        projectId: true,
        supplierNo: true,
        issuedOn: true,
        netEur: true,
        status: true,
        legacyParty: true,
        supplier: { select: { id: true, name: true } },
        category: { select: { name: true } },
        creditNotes: {
          where: { cancelledAt: null },
          select: { netEur: true, grossEur: true },
        },
      },
    });
    const vatBp = await this.settings.get('vat_bp');
    const out = new Map<number, typeof rows>();
    const rows = bills.map((b) => {
      const creditCents = b.creditNotes.reduce(
        (a, c) =>
          a +
          (c.netEur != null
            ? toCents(c.netEur)
            : netFromGross(toCents(c.grossEur), vatBp)),
        0,
      );
      return {
        billId: b.id,
        projectId: b.projectId!,
        supplierNo: b.supplierNo,
        issuedOn: isoDay(b.issuedOn)!,
        supplier: b.supplier,
        supplierName: b.supplier?.name ?? b.legacyParty ?? '—',
        category: b.category?.name ?? null,
        status: b.status.toLowerCase(),
        netCents: toCents(b.netEur) - creditCents,
      };
    });
    for (const r of rows) {
      const list = out.get(r.projectId) ?? [];
      list.push(r);
      out.set(r.projectId, list);
    }
    return out;
  }

  /**
   * "Paratë e projektit · Pozicioni sot" (page 21): collected from the
   * client minus what the project's tagged bills have been paid, with TVSH.
   * Supplier payments are not tied to bills, so a bill counts as paid as far
   * as the supplier's ledger covers it (oldest first, the "Mbuluar" mark).
   * Below: what is still to come in (open këste) and to go out (the unpaid
   * part of the project's bills). No due dates: only the expected day.
   */
  private async cash(
    bills: {
      billId: number;
      supplier: { id: number } | null;
      supplierName: string;
      issuedOn: string;
      status: string;
    }[],
    installments: {
      no: number;
      label: string;
      leftCents: number;
      expectedOn: string | null;
    }[],
    collectedCents: number,
  ) {
    const supplierIds = [
      ...new Set(bills.flatMap((b) => (b.supplier ? [b.supplier.id] : []))),
    ];
    const inputs = supplierIds.length
      ? await loadSupplierInputs(this.prisma, supplierIds)
      : new Map();
    const paid = new Map<number, number>();
    const gross = new Map<number, number>();
    for (const [, inp] of inputs) {
      for (const b of inp.bills) gross.set(Number(b.id), b.grossCents);
      for (const row of supplierLedger(
        inp.bills,
        inp.creditNotes,
        inp.payments,
      )) {
        if (row.kind !== 'bill') continue;
        const id = Number(row.billId);
        const c = row.covered;
        paid.set(
          id,
          c.kind === 'full' ? row.amountCents : c.kind === 'part' ? c.cents : 0,
        );
      }
    }
    const paidCents = bills.reduce((a, b) => a + (paid.get(b.billId) ?? 0), 0);
    const lines = [
      ...installments
        .filter((k) => k.leftCents > 0)
        .map((k) => ({
          direction: 'in' as const,
          label: `Kësti ${k.no} · ${k.label}`,
          on: k.expectedOn,
          cents: k.leftCents,
        })),
      ...bills
        .filter((b) => b.supplier)
        .map((b) => ({
          direction: 'out' as const,
          label: b.supplierName,
          on: b.issuedOn,
          status: b.status,
          cents: (gross.get(b.billId) ?? 0) - (paid.get(b.billId) ?? 0),
        }))
        .filter((l) => l.cents > 0),
    ];
    return {
      collectedCents,
      paidCents,
      positionCents: collectedCents - paidCents,
      lines,
    };
  }

  /** Decision 6: the latest Kalkulo calculation linked to the project. */
  private async budgets(projectIds: number[]) {
    const calcs = await this.prisma.solarCalculation.findMany({
      where: { projectId: { in: projectIds } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, projectId: true, result: true, createdAt: true },
    });
    const out = new Map<
      number,
      {
        calculationId: number;
        on: string;
        totalCents: number;
        byKey: Record<BudgetKey | 'labour', number>;
      }
    >();
    for (const c of calcs) {
      if (c.projectId == null || out.has(c.projectId)) continue;
      const r = (c.result ?? {}) as CalcResult;
      const m = r.materials ?? {};
      const byKey = {
        panels: eurToCents(m.panels),
        inverter: eurToCents(m.inverter),
        cable: eurToCents(m.cable),
        mounting: eurToCents(m.mounting),
        labour: eurToCents(r.labourEur),
      };
      out.set(c.projectId, {
        calculationId: c.id,
        on: isoDay(c.createdAt)!,
        totalCents: Object.values(byKey).reduce((a, b) => a + b, 0),
        byKey,
      });
    }
    return out;
  }

  /** Terreni progress 0–100, when the project has a blueprint. The Terreni
   *  module imports Financa, so its service is looked up, not injected. */
  private async terreniPct(projectId: number): Promise<number | null> {
    try {
      const { TerreniStateService } =
        await import('../../terreni/terreni-state.service');
      const state = this.moduleRef.get(TerreniStateService, { strict: false });
      const loaded = await state.load(this.prisma, projectId);
      const p = await state.progress(this.prisma, loaded, false);
      return p ? Math.round(p.pct * 100) : null;
    } catch (e) {
      this.log.debug(`terreni progress for ${projectId}: ${String(e)}`);
      return null;
    }
  }

  // ---------- Money per project ----------

  /** The money of many projects at once (Pasqyra, the assistant). */
  async moneyOf(projectIds: number[]) {
    const ids = [...new Set(projectIds)];
    const out = new Map<number, ProjectMoneyRow>();
    if (ids.length === 0) return out;
    const [contracts, invoices, material, work, budgets, vatBp] =
      await Promise.all([
        this.contracts.list(FinanceContractType.CLIENT),
        this.prisma.invoice.findMany({
          where: { projectId: { in: ids } },
          include: invoiceWithPayments,
        }),
        this.material(ids),
        this.work(ids),
        this.budgets(ids),
        this.settings.get('vat_bp'),
      ]);
    for (const id of ids) {
      const cs = contracts.filter(
        (c) => c.project?.id === id && c.status !== FinanceContractStatus.DRAFT,
      );
      const inv = invoices
        .filter((i) => i.projectId === id)
        .map(toInvoiceMoney)
        .filter((i) => !i.cancelled);
      const materialCents = (material.get(id) ?? []).reduce(
        (a, r) => a + r.cents,
        0,
      );
      const workCents = (work.get(id) ?? []).reduce(
        (a, r) => a + r.netCents,
        0,
      );
      const budgetCents = budgets.get(id)?.totalCents ?? null;
      const contractNetCents = cs.reduce(
        (a, c) => a + c.netWithAnnexesCents,
        0,
      );
      const m = projectMoney({
        contractNetCents,
        contractGrossCents: cs.reduce((a, c) => a + c.grossWithAnnexesCents, 0),
        vatBp: cs[0]?.vatBp ?? vatBp,
        budgetCents,
        materialCents,
        workCents,
        invoicedGrossCents: inv.reduce(
          (a, i) => a + i.grossCents - i.creditNotesCents,
          0,
        ),
        collectedGrossCents: inv.reduce((a, i) => a + i.receivedCents, 0),
        finished:
          cs.length > 0 &&
          cs.every((c) => c.status === FinanceContractStatus.FINISHED),
      });
      out.set(id, {
        ...m,
        budgetCents,
        materialCents,
        workCents,
        contractNetCents,
      });
    }
    return out;
  }

  /** "Marzha sipas projekteve" (8.1): every project with a client contract. */
  async margins() {
    const contracts = (
      await this.contracts.list(FinanceContractType.CLIENT)
    ).filter((c) => c.project && c.status !== FinanceContractStatus.DRAFT);
    const projects = new Map(contracts.map((c) => [c.project!.id, c.project!]));
    const money = await this.moneyOf([...projects.keys()]);
    return [...projects.values()]
      .map((p) => {
        const m = money.get(p.id)!;
        const contractGross = contracts
          .filter((c) => c.project?.id === p.id)
          .reduce((a, c) => a + c.grossWithAnnexesCents, 0);
        return {
          project: p,
          contractNetCents: m.contractNetCents,
          invoicedShare:
            contractGross > 0 ? m.invoicedGrossCents / contractGross : 0,
          invoicedNetCents: m.invoicedNetCents,
          costSoFarCents: m.costSoFarCents,
          budgetCents: m.budgetCents,
          marginSoFarCents: m.marginSoFarCents,
          expectedMarginCents: m.expectedMarginCents,
          financedByAceCents: m.financedByAceCents,
          overBudget: m.overBudget,
        };
      })
      .sort((a, b) => b.financedByAceCents - a.financedByAceCents);
  }

  /** Projektet → Paratë (8.12). */
  async page(projectId: number, user: FinanceUser) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, title: true, code: true, stage: true },
    });
    if (!project) throw new NotFoundException('Projekti nuk u gjet');
    if (!(await this.canSeeProject(user, projectId)))
      throw new ForbiddenException('Paratë e këtij projekti nuk janë për ju.');

    const [money, material, work, budgets, contracts, pct] = await Promise.all([
      this.moneyOf([projectId]),
      this.material([projectId]),
      this.work([projectId]),
      this.budgets([projectId]),
      this.contracts.list(FinanceContractType.CLIENT),
      this.terreniPct(projectId),
    ]);
    const m = money.get(projectId)!;
    const cs = contracts.filter(
      (c) =>
        c.project?.id === projectId && c.status !== FinanceContractStatus.DRAFT,
    );
    const contractGrossCents = cs.reduce(
      (a, c) => a + c.grossWithAnnexesCents,
      0,
    );
    const budget = budgets.get(projectId) ?? null;
    const rows = material.get(projectId) ?? [];

    // Materiali by Kalkulo category: budget · issued · left from budget.
    const materialByBudget: {
      key: string;
      label: string;
      budgetCents: number | null;
      issuedCents: number;
      leftCents: number | null;
    }[] = (Object.keys(BUDGET_KEYS) as BudgetKey[]).map((key) => {
      const issued = rows
        .filter((r) =>
          (BUDGET_KEYS[key].categories as readonly ProductCategory[]).includes(
            r.category,
          ),
        )
        .reduce((a, r) => a + r.cents, 0);
      const b = budget ? budget.byKey[key] : null;
      return {
        key,
        label: BUDGET_KEYS[key].label,
        budgetCents: b,
        issuedCents: issued,
        leftCents: b == null ? null : b - issued,
      };
    });
    const otherCents = rows
      .filter(
        (r) =>
          !Object.values(BUDGET_KEYS).some((k) =>
            (k.categories as readonly ProductCategory[]).includes(r.category),
          ),
      )
      .reduce((a, r) => a + r.cents, 0);
    if (otherCents > 0)
      materialByBudget.push({
        key: 'other',
        label: 'Tjetër (bateri e të tjera)',
        budgetCents: null,
        issuedCents: otherCents,
        leftCents: null,
      });

    // Puna dhe shërbimet: tagged bills grouped by supplier.
    const bills = work.get(projectId) ?? [];
    const bySupplier = new Map<
      string,
      {
        supplier: { id: number; name: string } | null;
        name: string;
        cents: number;
        bills: typeof bills;
      }
    >();
    for (const b of bills) {
      const key = b.supplier ? `s${b.supplier.id}` : `n${b.supplierName}`;
      const g = bySupplier.get(key) ?? {
        supplier: b.supplier,
        name: b.supplierName,
        cents: 0,
        bills: [],
      };
      g.cents += b.netCents;
      g.bills.push(b);
      bySupplier.set(key, g);
    }

    const cash = await this.cash(
      bills,
      cs.flatMap((c) =>
        c.installments.map((k) => ({
          no: k.no,
          label: k.label,
          leftCents: k.leftCents,
          expectedOn: k.expectedOn,
        })),
      ),
      m.collectedGrossCents,
    );

    return {
      project,
      cash,
      contractGrossCents,
      contractNetCents: m.contractNetCents,
      invoicedGrossCents: m.invoicedGrossCents,
      collectedGrossCents: m.collectedGrossCents,
      leftGrossCents: m.leftGrossCents,
      materialCents: m.materialCents,
      workCents: m.workCents,
      costSoFarCents: m.costSoFarCents,
      financedByAceCents: m.financedByAceCents,
      marginSoFarCents: m.marginSoFarCents,
      expectedMarginCents: m.expectedMarginCents,
      invoicedNetCents: m.invoicedNetCents,
      overBudget: m.overBudget,
      budget: budget
        ? {
            calculationId: budget.calculationId,
            on: budget.on,
            totalCents: budget.totalCents,
            labourCents: budget.byKey.labour,
          }
        : null,
      finished:
        cs.length > 0 &&
        cs.every((c) => c.status === FinanceContractStatus.FINISHED),
      installments: cs.flatMap((c) =>
        c.installments.map((k) => ({
          id: k.id,
          contractId: c.id,
          no: k.no,
          label: k.label,
          shareBp: k.shareBp,
          amountGrossCents: k.amountGrossCents,
          status: k.status,
          expectedOn: k.expectedOn,
        })),
      ),
      material: { rows, byBudget: materialByBudget },
      work: [...bySupplier.values()].sort((a, b) => b.cents - a.cents),
      terreniPct: pct,
      invoicedPct:
        contractGrossCents > 0
          ? Math.round((m.invoicedGrossCents * 100) / contractGrossCents)
          : null,
      invoicingBehind:
        pct != null &&
        invoicingBehindWork(
          pct,
          m.invoicedGrossCents,
          contractGrossCents,
          BEHIND_POINTS,
        ),
    };
  }
}
