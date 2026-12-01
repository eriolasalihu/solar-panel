import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  FinanceBillDecision,
  FinanceBillStatus,
  FinanceBillTag,
  FinanceCheckResult,
  FinanceComparedWith,
  FinanceCreditDirection,
  FinanceDocumentType,
  Prisma,
  ShipmentStatus,
  StockMovementType,
  StockRole,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { CancelDto } from './dto/contracts.dto';
import {
  BillDecisionDto,
  BillNoteDto,
  CreateBillDto,
  CreditNoteDto,
  UpdateBillDto,
} from './dto/money-out.dto';
import {
  BillLineIn,
  billArithmeticOk,
  checkBill,
  fromCents,
  LineReferences,
  ratioBp,
  toCents,
} from './engine';
import { financeAudit } from './finance-audit';
import { FinanceSettingsService } from './finance-settings.service';
import {
  billStatusKey,
  loadSupplierInputs,
  supplierMoneyRow,
  supplierTotals,
} from './finance-supplier-money';
import { FinanceUser } from './finance-v2.access';
import { dayDate, isoDay } from './finance-v2.money';

// Faturat e marra (spec 6.2, 8.4, 8.5): a bill enters from its file, gets one
// tag (project / stock / company), is compared with whatever exists, and is
// either in order or contested. Only a contested bill needs an owner.

export const BILL_NOT_FOUND = 'Fatura e marrë nuk u gjet';

const billInclude = {
  supplier: { select: { id: true, name: true } },
  project: { select: { id: true, title: true, code: true } },
  category: { select: { id: true, name: true, kind: true } },
  shipment: { select: { id: true, name: true } },
  lines: { orderBy: { position: 'asc' } },
  checks: { orderBy: { id: 'asc' } },
  creditNotes: { where: { cancelledAt: null }, orderBy: { issuedOn: 'asc' } },
} satisfies Prisma.FinanceBillInclude;

type BillRow = Prisma.FinanceBillGetPayload<{ include: typeof billInclude }>;

const COMPARED: Record<FinanceComparedWith, string> = {
  PROFORMA: 'proforma',
  CONTRACT: 'contract',
  STOCK_RECEIPT: 'stock_receipt',
  LAST_PRICE: 'last_price',
  NONE: 'none',
};

const num = (d: Prisma.Decimal | null) => (d == null ? null : Number(d));

@Injectable()
export class FinanceBillsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: FinanceSettingsService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------- Reading ----------

  private view(b: BillRow) {
    const over = b.checks.filter(
      (c) => c.result === FinanceCheckResult.OVER_TOLERANCE,
    );
    const compared = [
      ...new Set(
        b.checks
          .filter((c) => c.comparedWith !== FinanceComparedWith.NONE)
          .map((c) => COMPARED[c.comparedWith]),
      ),
    ];
    const creditCents = b.creditNotes.reduce(
      (a, c) => a + toCents(c.grossEur),
      0,
    );
    return {
      id: b.id,
      supplier: b.supplier,
      legacyParty: b.legacyParty,
      supplierNo: b.supplierNo,
      issuedOn: isoDay(b.issuedOn),
      receivedOn: isoDay(b.receivedOn),
      netCents: toCents(b.netEur),
      vatCents: toCents(b.vatEur),
      grossCents: toCents(b.grossEur),
      creditNotesCents: creditCents,
      tag: b.tag,
      project: b.project,
      category: b.category,
      shipment: b.shipment,
      description: b.description,
      status: billStatusKey(b),
      match: {
        compared,
        result:
          b.checks.length === 0 || compared.length === 0
            ? ('none' as const)
            : over.length
              ? ('over' as const)
              : ('ok' as const),
        differenceCents: over.reduce(
          (a, c) => a + (c.differenceEur ? toCents(c.differenceEur) : 0),
          0,
        ),
        // For the list's pills ("3 nga 3 përputhen", "Çmimi +4.8%").
        lines: new Set(
          b.checks
            .filter((c) => c.comparedWith !== FinanceComparedWith.NONE)
            .map((c) => c.billLineId),
        ).size,
        okLines: [
          ...new Set(
            b.checks
              .filter((c) => c.comparedWith !== FinanceComparedWith.NONE)
              .map((c) => c.billLineId),
          ),
        ].filter((lineId) => !over.some((c) => c.billLineId === lineId)).length,
        over: over.map((c) => ({
          measure: c.measure,
          differenceBp: c.differenceBp,
        })),
      },
      firstLine: b.lines[0]
        ? {
            description: b.lines[0].description,
            qty: Number(b.lines[0].qty),
            unit: b.lines[0].unit,
          }
        : null,
      lineCount: b.lines.length,
      note: b.note,
      noteAt: b.noteAt,
      decision: b.decision,
      decidedAt: b.decidedAt,
      cancelledAt: b.cancelledAt,
      cancelNote: b.cancelNote,
      createdAt: b.createdAt,
      legacy: b.legacyCostId != null,
    };
  }

  async list() {
    const rows = await this.prisma.financeBill.findMany({
      include: billInclude,
      orderBy: [{ issuedOn: 'desc' }, { id: 'desc' }],
    });
    return rows.map((b) => this.view(b));
  }

  /** The four cards and the status strip of Faturat e marra (8.4). */
  async summary(year = new Date().getUTCFullYear()) {
    const [yearBills, statuses, inputs] = await Promise.all([
      this.prisma.financeBill.aggregate({
        where: {
          cancelledAt: null,
          issuedOn: {
            gte: new Date(Date.UTC(year, 0, 1)),
            lt: new Date(Date.UTC(year + 1, 0, 1)),
          },
        },
        _sum: { grossEur: true },
        _count: { _all: true },
      }),
      this.prisma.financeBill.groupBy({
        by: ['status'],
        where: { cancelledAt: null },
        _count: { _all: true },
      }),
      loadSupplierInputs(this.prisma),
    ]);
    const rows = [...inputs.entries()].map(([id, i]) =>
      supplierMoneyRow(id, i),
    );
    const totals = supplierTotals(rows);
    const strip = Object.fromEntries(
      Object.values(FinanceBillStatus).map((s) => [s.toLowerCase(), 0]),
    ) as Record<string, number>;
    for (const s of statuses) strip[s.status.toLowerCase()] = s._count._all;
    return {
      year,
      billsCents: toCents(yearBills._sum.grossEur ?? 0),
      billsCount: yearBills._count._all,
      ...totals,
      strip,
    };
  }

  private async row(id: number) {
    const b = await this.prisma.financeBill.findUnique({
      where: { id },
      include: billInclude,
    });
    if (!b) throw new NotFoundException(BILL_NOT_FOUND);
    return b;
  }

  /** Kontrolli (8.5): the bill, its lines, every comparison and a warning
   * when the IBAN printed on it is not the supplier's verified one. */
  async get(id: number) {
    const b = await this.row(id);
    const tolerance = {
      toleranceBp: await this.settings.get('tolerance_bp'),
      toleranceMinCents: await this.settings.get('tolerance_min_cents'),
    };
    let ibanWarning: string | null = null;
    // "I njëjtë me llogarinë e verifikuar" on the read fields (page 11).
    let ibanCheck: 'verified' | 'unverified' | 'unknown' | null = null;
    const supplierNui = b.supplierId
      ? ((
          await this.prisma.supplier.findUnique({
            where: { id: b.supplierId },
            select: { nui: true },
          })
        )?.nui ?? null)
      : null;
    if (b.ibanOnBill && b.supplierId) {
      const clean = (s: string) => s.replace(/\s+/g, '').toUpperCase();
      const accounts = await this.prisma.financeSupplierBankAccount.findMany({
        where: { supplierId: b.supplierId, cancelledAt: null, active: true },
        select: { iban: true, verifiedAt: true },
      });
      const match = accounts.find(
        (a) => clean(a.iban) === clean(b.ibanOnBill!),
      );
      ibanCheck = !match
        ? 'unknown'
        : match.verifiedAt
          ? 'verified'
          : 'unverified';
      if (!match)
        ibanWarning =
          'IBAN-i në faturë nuk është te llogaritë e furnitorit. Mos e ndrysho llogarinë: telefono furnitorin në një numër të njohur.';
      else if (!match.verifiedAt)
        ibanWarning = 'IBAN-i në faturë është i furnitorit, por pa verifikuar.';
    }
    return {
      ...this.view(b),
      tolerance,
      ibanOnBill: b.ibanOnBill,
      ibanWarning,
      ibanCheck,
      supplierNui,
      extraction: b.extraction,
      noteById: b.noteById,
      decidedById: b.decidedById,
      lines: b.lines.map((l) => ({
        id: l.id,
        description: l.description,
        productId: l.productId,
        qty: Number(l.qty),
        unit: l.unit,
        unitPriceCents: Math.round(Number(l.unitPriceEur) * 10000) / 100,
        netCents: toCents(l.netEur),
      })),
      checks: b.checks.map((c) => ({
        id: c.id,
        billLineId: c.billLineId,
        comparedWith: COMPARED[c.comparedWith],
        ref: c.ref,
        measure: c.measure,
        expected: num(c.expected),
        found: num(c.found),
        differenceCents: c.differenceEur ? toCents(c.differenceEur) : null,
        differenceBp: c.differenceBp,
        result: c.result === FinanceCheckResult.OK ? 'ok' : 'over_tolerance',
      })),
      creditNotes: b.creditNotes.map((c) => ({
        id: c.id,
        number: c.number,
        issuedOn: isoDay(c.issuedOn),
        grossCents: toCents(c.grossEur),
        note: c.note,
      })),
    };
  }

  async history(id: number) {
    const b = await this.prisma.financeBill.findUnique({
      where: { id },
      select: { id: true, creditNotes: { select: { id: true } } },
    });
    if (!b) throw new NotFoundException(BILL_NOT_FOUND);
    const rows = await this.prisma.financeAudit.findMany({
      where: {
        OR: [
          { tableName: 'FinanceBill', rowId: String(b.id) },
          {
            tableName: 'FinanceCreditNote',
            rowId: { in: b.creditNotes.map((c) => String(c.id)) },
          },
        ],
      },
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      take: 200,
    });
    const users = await this.prisma.user.findMany({
      where: {
        id: {
          in: [
            ...new Set(
              rows.flatMap((r) => (r.actorId == null ? [] : [r.actorId])),
            ),
          ],
        },
      },
      select: { id: true, fullName: true },
    });
    const nameOf = new Map(users.map((u) => [u.id, u.fullName]));
    return rows.map((r) => ({
      id: r.id,
      at: r.at,
      action: r.action,
      tableName: r.tableName,
      rowId: r.rowId,
      actor:
        r.actorId == null
          ? null
          : { id: r.actorId, name: nameOf.get(r.actorId) ?? null },
      note: r.note,
      after: r.after,
    }));
  }

  /** Projects and categories for "Ku shkon", the supplier's last tag. */
  async categories() {
    return this.prisma.financeCategory.findMany({
      where: { active: true },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, kind: true },
    });
  }

  /** What this supplier's last bill went to: the proposal for a new one. */
  async lastTagOf(supplierId: number) {
    const last = await this.prisma.financeBill.findFirst({
      where: { supplierId, cancelledAt: null },
      orderBy: [{ issuedOn: 'desc' }, { id: 'desc' }],
      select: { tag: true, categoryId: true, projectId: true },
    });
    return last ?? null;
  }

  // ---------- The check (6.2 step 3) ----------

  /**
   * What each line can be compared with today: the quantity received in a
   * linked shipment, and the unit price on this supplier's previous bill for
   * the same product (or the same description). No proformas exist in the
   * app and supplier contracts hold no prices, so "agreed" is never set.
   */
  private async references(
    tx: Prisma.TransactionClient,
    bill: {
      id: number;
      supplierId: number | null;
      issuedOn: Date;
      shipmentId: number | null;
    },
    lines: { productId: number | null; description: string }[],
  ): Promise<LineReferences[]> {
    // The stock receipt (6.2): the linked shipment, or else the one received
    // shipment from this supplier around the bill date that holds the item.
    const linked = bill.shipmentId
      ? await this.receivedQty(tx, [bill.shipmentId])
      : null;
    const nearby =
      !bill.shipmentId && bill.supplierId != null
        ? await this.nearbyReceipts(tx, bill.supplierId, bill.issuedOn)
        : [];
    const out: LineReferences[] = [];
    for (const l of lines) {
      const refs: LineReferences = {};
      if (l.productId != null) {
        if (linked?.qty.has(l.productId)) {
          refs.received = {
            ref: linked.names.get(l.productId)!,
            qty: linked.qty.get(l.productId)!,
          };
        } else if (!bill.shipmentId) {
          const hits = nearby.filter((r) => r.qty.has(l.productId!));
          // Two shipments with the item: no guess, no comparison.
          if (hits.length === 1)
            refs.received = {
              ref: hits[0]!.name,
              qty: hits[0]!.qty.get(l.productId)!,
            };
        }
      }
      if (bill.supplierId != null) {
        const prev = await tx.financeBillLine.findFirst({
          where: {
            billId: { not: bill.id },
            bill: {
              supplierId: bill.supplierId,
              cancelledAt: null,
              issuedOn: { lte: bill.issuedOn },
            },
            ...(l.productId != null
              ? { productId: l.productId }
              : {
                  description: { equals: l.description, mode: 'insensitive' },
                }),
          },
          orderBy: [{ bill: { issuedOn: 'desc' } }, { id: 'desc' }],
          select: {
            unitPriceEur: true,
            bill: { select: { supplierNo: true } },
          },
        });
        if (prev)
          refs.lastPrice = {
            ref: prev.bill.supplierNo,
            unitPriceCents: Math.round(Number(prev.unitPriceEur) * 10000) / 100,
          };
      }
      out.push(refs);
    }
    return out;
  }

  /**
   * What arrived, per product: the stock receipts (IN movements) of a
   * received shipment, else its lines (a shipment sent straight to a site
   * never enters the depot, so it has no movements).
   */
  private async receivedQty(
    tx: Prisma.TransactionClient,
    shipmentIds: number[],
  ) {
    const shipments = await tx.shipment.findMany({
      where: { id: { in: shipmentIds } },
      select: {
        id: true,
        name: true,
        status: true,
        lines: { select: { productId: true, quantity: true } },
        movements: {
          where: { type: StockMovementType.IN },
          select: { productId: true, quantity: true },
        },
        splitTo: {
          select: { lines: { select: { productId: true, quantity: true } } },
        },
      },
    });
    const qty = new Map<number, number>();
    const names = new Map<number, string>();
    for (const sh of shipments) {
      const received =
        sh.status === ShipmentStatus.RECEIVED &&
        (sh.movements.length > 0 || sh.splitTo.length > 0);
      const rows = received
        ? [...sh.movements, ...sh.splitTo.flatMap((x) => x.lines)]
        : sh.lines;
      const label = received ? `Pranimi · ${sh.name}` : sh.name;
      for (const r of rows) {
        qty.set(r.productId, (qty.get(r.productId) ?? 0) + r.quantity);
        names.set(r.productId, label);
      }
    }
    return { qty, names };
  }

  /** Received shipments of this supplier within 60 days of the bill. */
  private async nearbyReceipts(
    tx: Prisma.TransactionClient,
    supplierId: number,
    issuedOn: Date,
  ) {
    const day = 86_400_000;
    const shipments = await tx.shipment.findMany({
      where: {
        supplierId,
        status: ShipmentStatus.RECEIVED,
        splitFromId: null,
        receivedAt: {
          gte: new Date(issuedOn.getTime() - 60 * day),
          lte: new Date(issuedOn.getTime() + 60 * day),
        },
      },
      select: { id: true },
    });
    return Promise.all(
      shipments.map(async (sh) => {
        const r = await this.receivedQty(tx, [sh.id]);
        return { name: [...r.names.values()][0] ?? '', qty: r.qty };
      }),
    );
  }

  /** Runs the check, writes `bill_checks`, returns the new status. */
  private async runCheck(
    tx: Prisma.TransactionClient,
    billId: number,
    actorId: number,
  ): Promise<FinanceBillStatus> {
    const bill = await tx.financeBill.findUniqueOrThrow({
      where: { id: billId },
      include: { lines: { orderBy: { position: 'asc' } } },
    });
    const tolerance = {
      toleranceBp: await this.settings.get('tolerance_bp'),
      toleranceMinCents: await this.settings.get('tolerance_min_cents'),
    };
    const refs = await this.references(tx, bill, bill.lines);
    const ins: BillLineIn[] = bill.lines.map((l, i) => ({
      qty: Number(l.qty),
      unitPriceCents: Math.round(Number(l.unitPriceEur) * 10000) / 100,
      references: refs[i] ?? {},
    }));
    const result = checkBill(ins, tolerance);
    const rows: Prisma.FinanceBillCheckCreateManyInput[] = [];
    result.lines.forEach((r, i) => {
      const line = bill.lines[i]!;
      for (const c of r.checks) {
        rows.push({
          billId,
          billLineId: line.id,
          comparedWith: c.comparedWith.toUpperCase() as FinanceComparedWith,
          ref: c.ref,
          measure: c.measure ?? null,
          expected: c.expected,
          found: c.found,
          // Each row keeps its own part of the line's difference, so a
          // receipt that matches shows 0 and the rows add up to the line.
          differenceEur:
            r.checked && c.differenceCents != null
              ? fromCents(c.differenceCents)
              : null,
          differenceBp:
            r.checked && c.differenceCents != null
              ? ratioBp(c.differenceCents, r.expectedCents ?? 0)
              : null,
          // The line decides (spec 6.2); within an over line, the rows that
          // carry a part of the difference are the ones marked.
          result:
            r.result === 'over_tolerance' &&
            c.governing &&
            (c.differenceCents ?? 0) !== 0
              ? FinanceCheckResult.OVER_TOLERANCE
              : FinanceCheckResult.OK,
          createdById: actorId,
        });
      }
    });
    if (bill.lines.length === 0)
      rows.push({
        billId,
        comparedWith: FinanceComparedWith.NONE,
        result: FinanceCheckResult.OK,
        createdById: actorId,
      });
    await tx.financeBillCheck.createMany({ data: rows });
    return result.status === 'kontestuar'
      ? FinanceBillStatus.KONTESTUAR
      : FinanceBillStatus.NE_RREGULL;
  }

  // ---------- Writing ----------

  private assertTag(tag: FinanceBillTag, projectId: number | null | undefined) {
    if (tag === FinanceBillTag.PROJECT && !projectId)
      throw new BadRequestException(
        'Zgjidh projektin: fatura shkon te projekti',
      );
  }

  private async notifyOwners(
    tx: Prisma.TransactionClient,
    billId: number,
    title: string,
    body: string | null,
    exceptUserId: number,
  ) {
    const owners = await tx.user.findMany({
      where: {
        stockRole: StockRole.ADMIN,
        active: true,
        NOT: { id: exceptUserId },
      },
      select: { id: true },
    });
    await this.notifications.notify(
      tx,
      owners.map((u) => u.id),
      {
        type: 'FINANCE_BILL_CONTESTED',
        title,
        body,
        link: `/finance/faturat-e-marra/${billId}`,
      },
    );
  }

  /**
   * Erza confirms what was read: the bill is saved, checked at once and
   * lands in "Në rregull" or "Kontestuar". The same supplier and number
   * twice is refused. Arithmetic problems are warnings, never blocks.
   */
  async create(dto: CreateBillDto, actor: FinanceUser) {
    this.assertTag(dto.tag, dto.projectId);
    if (!dto.supplierId && !dto.newSupplierName?.trim())
      throw new BadRequestException('Zgjidh furnitorin');
    const lines = dto.lines ?? [];
    const arithmetic = billArithmeticOk({
      netCents: dto.netCents,
      vatCents: dto.vatCents,
      grossCents: dto.grossCents,
      lineNetsCents: lines.map((l) => l.netCents),
    });
    const warnings: { code: string; message: string }[] = [];
    if (!arithmetic.totals)
      warnings.push({
        code: 'totals',
        message: 'Shuma pa TVSH + TVSH nuk jep totalin. Kontrollo.',
      });
    if (!arithmetic.lines)
      warnings.push({
        code: 'lines',
        message: 'Rreshtat nuk japin shumën pa TVSH. Kontrollo.',
      });

    try {
      const id = await this.prisma.$transaction(async (tx) => {
        let supplierId = dto.supplierId ?? null;
        if (!supplierId) {
          const s = await tx.supplier.create({
            data: {
              name: dto.newSupplierName!.trim(),
              nui: dto.newSupplierNui?.trim() || null,
              country: 'Kosovo',
            },
          });
          supplierId = s.id;
          await financeAudit(tx, {
            tableName: 'Supplier',
            rowId: s.id,
            action: 'supplier.created',
            actorId: actor.id,
            after: { name: s.name, nui: s.nui },
          });
        } else if (
          !(await tx.supplier.findUnique({
            where: { id: supplierId },
            select: { id: true },
          }))
        ) {
          throw new BadRequestException('Furnitori nuk u gjet');
        }
        const bill = await tx.financeBill.create({
          data: {
            supplierId,
            supplierNo: dto.supplierNo.trim(),
            issuedOn: dayDate(dto.issuedOn)!,
            receivedOn: dayDate(dto.receivedOn),
            netEur: fromCents(dto.netCents),
            vatEur: fromCents(dto.vatCents),
            grossEur: fromCents(dto.grossCents),
            tag: dto.tag,
            projectId:
              dto.tag === FinanceBillTag.PROJECT ? dto.projectId! : null,
            shipmentId: dto.shipmentId ?? null,
            categoryId: dto.categoryId ?? null,
            description: dto.description?.trim() || null,
            ibanOnBill: dto.ibanOnBill?.trim() || null,
            extraction: dto.readFields?.length
              ? { readFields: dto.readFields }
              : undefined,
            status: FinanceBillStatus.NE_KONTROLL,
            createdById: actor.id,
            lines: {
              create: lines.map((l, i) => ({
                position: i,
                description: l.description.trim(),
                productId: l.productId ?? null,
                qty: l.qty,
                unit: l.unit?.trim() || null,
                unitPriceEur: (l.unitPriceCents / 100).toFixed(4),
                netEur: fromCents(l.netCents),
              })),
            },
          },
        });
        const status = await this.runCheck(tx, bill.id, actor.id);
        await tx.financeBill.update({
          where: { id: bill.id },
          data: { status },
        });
        if (dto.documentId) {
          const doc = await tx.financeDocument.findUnique({
            where: { id: dto.documentId },
            select: { id: true },
          });
          if (!doc) throw new BadRequestException('Dokumenti nuk u gjet');
          await tx.financeDocument.update({
            where: { id: doc.id },
            data: {
              supplierId,
              projectId:
                dto.tag === FinanceBillTag.PROJECT ? dto.projectId : undefined,
              amountEur: fromCents(dto.grossCents),
              docDate: dayDate(dto.issuedOn),
            },
          });
          await tx.financeDocumentLink.upsert({
            where: {
              documentId_recordType_recordId: {
                documentId: doc.id,
                recordType: 'FinanceBill',
                recordId: bill.id,
              },
            },
            create: {
              documentId: doc.id,
              recordType: 'FinanceBill',
              recordId: bill.id,
            },
            update: {},
          });
        }
        await financeAudit(tx, {
          tableName: 'FinanceBill',
          rowId: bill.id,
          action: 'bill.created',
          actorId: actor.id,
          projectId: bill.projectId,
          after: { ...dto, status },
        });
        if (status === FinanceBillStatus.KONTESTUAR) {
          await financeAudit(tx, {
            tableName: 'FinanceBill',
            rowId: bill.id,
            action: 'bill.contested',
            actorId: actor.id,
            projectId: bill.projectId,
          });
          await this.notifyOwners(
            tx,
            bill.id,
            `Faturë e kontestuar: ${dto.supplierNo}`,
            'Çmimi ose sasia nuk përputhen. Vendos: prano diferencën ose kërko notë kreditore.',
            actor.id,
          );
        }
        return bill.id;
      });
      return { bill: await this.get(id), warnings };
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      )
        throw new ConflictException(
          'Kjo faturë e këtij furnitori është ruajtur më parë (i njëjti numër)',
        );
      throw e;
    }
  }

  async update(id: number, dto: UpdateBillDto, actor: FinanceUser) {
    const b = await this.row(id);
    if (b.cancelledAt) throw new ConflictException('Fatura është anuluar');
    const tag = dto.tag ?? b.tag;
    const projectId = dto.projectId !== undefined ? dto.projectId : b.projectId;
    this.assertTag(tag, projectId);
    await this.prisma.$transaction(async (tx) => {
      await tx.financeBill.update({
        where: { id },
        data: {
          tag,
          projectId: tag === FinanceBillTag.PROJECT ? projectId : null,
          ...(dto.categoryId !== undefined && { categoryId: dto.categoryId }),
          ...(dto.shipmentId !== undefined && { shipmentId: dto.shipmentId }),
          ...(dto.description !== undefined && {
            description: dto.description?.trim() || null,
          }),
          updatedById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceBill',
        rowId: id,
        action: 'bill.updated',
        actorId: actor.id,
        projectId,
        before: {
          tag: b.tag,
          projectId: b.projectId,
          categoryId: b.categoryId,
        },
        after: dto,
      });
    });
    return this.get(id);
  }

  /** "Shënimi i Erzës" (8.5): saving it notifies the owners. */
  async setNote(id: number, dto: BillNoteDto, actor: FinanceUser) {
    const b = await this.row(id);
    if (b.cancelledAt) throw new ConflictException('Fatura është anuluar');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeBill.update({
        where: { id },
        data: { note: dto.note.trim(), noteById: actor.id, noteAt: new Date() },
      });
      await financeAudit(tx, {
        tableName: 'FinanceBill',
        rowId: id,
        action: 'bill.note',
        actorId: actor.id,
        projectId: b.projectId,
        note: dto.note.trim(),
      });
      if (b.status === FinanceBillStatus.KONTESTUAR)
        await this.notifyOwners(
          tx,
          id,
          `Shënim për faturën ${b.supplierNo} · ${b.supplier?.name ?? ''}`,
          dto.note.trim(),
          actor.id,
        );
    });
    return this.get(id);
  }

  /** The owners' decision on a contested bill (rule A-3, decision D-10). */
  async decide(id: number, dto: BillDecisionDto, actor: FinanceUser) {
    if (actor.stockRole !== StockRole.ADMIN)
      throw new ForbiddenException('Vendimin e merr një pronar');
    const b = await this.row(id);
    if (b.cancelledAt) throw new ConflictException('Fatura është anuluar');
    if (b.status !== FinanceBillStatus.KONTESTUAR)
      throw new ConflictException('Vetëm një faturë e kontestuar pret vendim');
    const status =
      dto.decision === FinanceBillDecision.ACCEPT_DIFFERENCE
        ? FinanceBillStatus.PRANUAR_ME_DIFERENCE
        : FinanceBillStatus.PRITET_NOTE;
    await this.prisma.$transaction(async (tx) => {
      await tx.financeBill.update({
        where: { id },
        data: {
          status,
          decision: dto.decision,
          decidedById: actor.id,
          decidedAt: new Date(),
          updatedById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceBill',
        rowId: id,
        action:
          dto.decision === FinanceBillDecision.ACCEPT_DIFFERENCE
            ? 'bill.accept_difference'
            : 'bill.request_credit_note',
        actorId: actor.id,
        projectId: b.projectId,
        note: dto.note?.trim() || null,
      });
      // Erza does the next step (the supplier, the credit note).
      const finance = await tx.user.findMany({
        where: { customsFinance: true, active: true, NOT: { id: actor.id } },
        select: { id: true },
      });
      await this.notifications.notify(
        tx,
        finance.map((u) => u.id),
        {
          type: 'FINANCE_BILL_DECIDED',
          title:
            dto.decision === FinanceBillDecision.ACCEPT_DIFFERENCE
              ? `Diferenca u pranua: ${b.supplierNo}`
              : `Kërko notë kreditore: ${b.supplierNo} · ${b.supplier?.name ?? ''}`,
          body: dto.note?.trim() || null,
          link: `/finance/faturat-e-marra/${id}`,
        },
      );
    });
    return this.get(id);
  }

  /** A credit note from the supplier on this bill: closes "Pritet notë". */
  async addCreditNote(id: number, dto: CreditNoteDto, actor: FinanceUser) {
    const b = await this.row(id);
    if (b.cancelledAt) throw new ConflictException('Fatura është anuluar');
    if (!b.supplierId)
      throw new ConflictException('Fatura nuk ka furnitor: zgjidhe më parë');
    await this.prisma.$transaction(async (tx) => {
      const note = await tx.financeCreditNote.create({
        data: {
          direction: FinanceCreditDirection.FROM_SUPPLIER,
          number: dto.number.trim(),
          billId: id,
          supplierId: b.supplierId,
          issuedOn: dayDate(dto.issuedOn)!,
          grossEur: fromCents(dto.grossCents),
          netEur: dto.netCents != null ? fromCents(dto.netCents) : null,
          note: dto.note?.trim() || null,
          createdById: actor.id,
        },
      });
      if (b.status === FinanceBillStatus.PRITET_NOTE)
        await tx.financeBill.update({
          where: { id },
          data: {
            status: FinanceBillStatus.MBYLLUR_ME_NOTE,
            updatedById: actor.id,
          },
        });
      if (dto.documentId)
        await linkDocument(tx, dto.documentId, 'FinanceCreditNote', note.id);
      await financeAudit(tx, {
        tableName: 'FinanceCreditNote',
        rowId: note.id,
        action: 'credit_note.created',
        actorId: actor.id,
        projectId: b.projectId,
        after: { ...dto, billId: id },
      });
    });
    return this.get(id);
  }

  async cancel(id: number, dto: CancelDto, actor: FinanceUser) {
    const b = await this.row(id);
    if (b.cancelledAt)
      throw new ConflictException('Fatura është anuluar më parë');
    if (b.creditNotes.length)
      throw new ConflictException(
        'Fatura ka notë kreditore: anuloje më parë notën',
      );
    await this.prisma.$transaction(async (tx) => {
      await tx.financeBill.update({
        where: { id },
        data: {
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelNote: dto.note.trim(),
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceBill',
        rowId: id,
        action: 'bill.cancelled',
        actorId: actor.id,
        projectId: b.projectId,
        note: dto.note.trim(),
      });
    });
    return this.get(id);
  }

  /** Bills waiting on an owner: "Vendimet që presin" (spec 10). */
  async contested() {
    const rows = await this.prisma.financeBill.findMany({
      where: { cancelledAt: null, status: FinanceBillStatus.KONTESTUAR },
      include: billInclude,
      orderBy: { issuedOn: 'asc' },
    });
    return rows.map((b) => this.view(b));
  }
}

/** Link a stored file to a record (idempotent). */
export async function linkDocument(
  tx: Prisma.TransactionClient,
  documentId: number,
  recordType: string,
  recordId: number,
) {
  const doc = await tx.financeDocument.findUnique({
    where: { id: documentId },
    select: { id: true, type: true },
  });
  if (!doc) throw new BadRequestException('Dokumenti nuk u gjet');
  await tx.financeDocumentLink.upsert({
    where: {
      documentId_recordType_recordId: { documentId, recordType, recordId },
    },
    create: { documentId, recordType, recordId },
    update: {},
  });
  return doc.type as FinanceDocumentType;
}
