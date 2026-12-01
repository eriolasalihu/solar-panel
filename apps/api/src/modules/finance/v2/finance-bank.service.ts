import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  FinanceBankLinkKind,
  FinanceBankLinkState,
  FinanceImportStatus,
  FinanceReceiptSource,
  Prisma,
} from '@prisma/client';
import { kosovoDay } from '../../../common/kosovo-time';
import { PrismaService } from '../../../database/prisma.service';
import { CancelDto } from './dto/contracts.dto';
import {
  BankAccountDto,
  LinkBankLineDto,
  ProposeBankImportDto,
} from './dto/bank.dto';
import {
  accountBalance,
  Cents,
  fromCents,
  isStale,
  matchLoanLine,
  overdraft,
  toCents,
} from './engine';
import { financeAudit } from './finance-audit';
import { linkDocument } from './finance-bills.service';
import { FinanceDocumentsService } from './finance-documents.service';
import { FinanceSettingsService } from './finance-settings.service';
import { FinanceUser } from './finance-v2.access';
import {
  dayDate,
  invoiceWithPayments,
  isoDay,
  toInvoiceMoney,
} from './finance-v2.money';
import { BankLineIn, parseBankRows } from './imports/bank-excel';
import {
  LearnedLink,
  LineLink,
  LinkContext,
  LinkedLine,
  linkBankLines,
} from './imports/bank-linking';
import { readFirstSheet } from './imports/excel';
import { invoiceLeft } from './engine/money-in';

type Tx = Prisma.TransactionClient;
type Db = PrismaService | Tx;

/** What a proposed import keeps until "Konfirmo": the parsed lines only.
 *  Links are worked out again on confirm, against the data of that moment. */
interface StoredProposal {
  lines: BankLineIn[];
  problems: unknown[];
}

const KIND_OF: Record<
  Exclude<LineLink['kind'], 'unlinked'>,
  FinanceBankLinkKind
> = {
  receipt: FinanceBankLinkKind.RECEIPT,
  supplier_payment: FinanceBankLinkKind.SUPPLIER_PAYMENT,
  loan: FinanceBankLinkKind.LOAN,
  plain: FinanceBankLinkKind.PLAIN,
};

const FIELD_TEXT: Record<string, string> = {
  prodataId: 'ID',
  valueOn: 'Data_Val',
  in: 'Hyrje',
  out: 'Dalje',
};

/**
 * Pagesat & Banka (spec 6.4, 7.2, 8.6): the four accounts with their
 * balance from Pro-Data's Excel, the import (upload → proposal → confirm),
 * linking lines by hand, and the supplier payments that came from the bank.
 */
@Injectable()
export class FinanceBankService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: FinanceSettingsService,
    private readonly documents: FinanceDocumentsService,
  ) {}

  private today() {
    return kosovoDay(new Date());
  }

  // ---------- Accounts ----------

  /** Each account: balance = opening + Σ in − Σ out, "deri më", stale,
   *  unlinked lines and the overdraft on it. */
  async accounts() {
    const [accounts, sums, unlinked, overdrafts, staleDays] = await Promise.all(
      [
        this.prisma.financeBankAccount.findMany({
          where: { active: true },
          orderBy: [{ position: 'asc' }, { id: 'asc' }],
        }),
        this.prisma.financeBankLine.groupBy({
          by: ['bankAccountId'],
          _sum: { inEur: true, outEur: true },
          _max: { valueOn: true },
          _count: { _all: true },
        }),
        this.prisma.financeBankLine.groupBy({
          by: ['bankAccountId'],
          where: { linkState: FinanceBankLinkState.UNLINKED },
          _count: { _all: true },
        }),
        this.prisma.financeOverdraft.findMany({ where: { cancelledAt: null } }),
        this.settings.get('bank_stale_days'),
      ],
    );
    const today = this.today();
    const rows = await Promise.all(
      accounts.map(async (a) => {
        const s = sums.find((x) => x.bankAccountId === a.id);
        const until = isoDay(s?._max.valueOn);
        // Lines before the opening date are not counted (spec 6.4).
        const before = a.openingOn
          ? await this.prisma.financeBankLine.aggregate({
              where: { bankAccountId: a.id, valueOn: { lt: a.openingOn } },
              _sum: { inEur: true, outEur: true },
            })
          : null;
        const balanceCents =
          toCents(a.openingBalanceEur) +
          toCents(s?._sum.inEur ?? 0) -
          toCents(s?._sum.outEur ?? 0) -
          (before
            ? toCents(before._sum.inEur ?? 0) - toCents(before._sum.outEur ?? 0)
            : 0);
        const od = overdrafts.find((o) => o.bankAccountId === a.id);
        return {
          id: a.id,
          name: a.name,
          bank: a.bank,
          iban: a.iban,
          openingCents: toCents(a.openingBalanceEur),
          openingOn: isoDay(a.openingOn),
          balanceCents,
          dataUntil: until,
          stale: isStale(until, today, staleDays),
          lines: s?._count._all ?? 0,
          unlinked:
            unlinked.find((x) => x.bankAccountId === a.id)?._count._all ?? 0,
          overdraft: od
            ? {
                id: od.id,
                rateBp: od.rateBp,
                endsOn: isoDay(od.endsOn),
                ...overdraft(toCents(od.limitEur), balanceCents),
              }
            : null,
        };
      }),
    );
    const known = rows.map((r) => r.dataUntil).filter(Boolean) as string[];
    return {
      accounts: rows,
      totalCents: rows.reduce((a, r) => a + r.balanceCents, 0),
      dataUntil: known.length ? known.sort()[known.length - 1] : null,
      unlinked: rows.reduce((a, r) => a + r.unlinked, 0),
      staleDays,
    };
  }

  /** Opening balance and IBAN of an account (Erza sets them once). */
  async updateAccount(id: number, dto: BankAccountDto, actor: FinanceUser) {
    const a = await this.prisma.financeBankAccount.findUnique({
      where: { id },
    });
    if (!a) throw new NotFoundException('Llogaria nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeBankAccount.update({
        where: { id },
        data: {
          openingBalanceEur:
            dto.openingCents != null ? fromCents(dto.openingCents) : undefined,
          openingOn:
            dto.openingOn !== undefined ? dayDate(dto.openingOn) : undefined,
          iban: dto.iban !== undefined ? dto.iban?.trim() || null : undefined,
          updatedById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceBankAccount',
        rowId: id,
        action: 'bank_account.updated',
        actorId: actor.id,
        before: {
          openingCents: toCents(a.openingBalanceEur),
          openingOn: isoDay(a.openingOn),
          iban: a.iban,
        },
        after: dto,
      });
    });
    return this.accounts();
  }

  // ---------- Lines ----------

  async lines(q: { accountId?: number; unlinked?: boolean; take?: number }) {
    const rows = await this.prisma.financeBankLine.findMany({
      where: {
        bankAccountId: q.accountId,
        linkState: q.unlinked ? FinanceBankLinkState.UNLINKED : undefined,
      },
      orderBy: [{ valueOn: 'desc' }, { id: 'desc' }],
      take: Math.min(q.take ?? 200, 500),
      include: {
        bankAccount: { select: { id: true, name: true } },
        receipts: {
          where: { cancelledAt: null },
          select: {
            amountEur: true,
            invoice: { select: { id: true, prodataNo: true } },
          },
        },
        supplierPayment: { select: { id: true, cancelledAt: true } },
        loanLines: { select: { loanId: true, no: true } },
      },
    });
    const names = await this.namesFor(rows);
    return rows.map((l) => ({
      id: l.id,
      account: l.bankAccount,
      prodataId: l.prodataId,
      valueOn: isoDay(l.valueOn),
      subject: l.subject,
      accountCode: l.accountCode,
      accountName: l.accountName,
      description: l.description,
      reference: l.reference,
      employee: l.employee,
      inCents: toCents(l.inEur),
      outCents: toCents(l.outEur),
      linkKind: l.linkKind?.toLowerCase() ?? null,
      linkState: l.linkState.toLowerCase(),
      partner: l.partnerId ? (names.partners.get(l.partnerId) ?? null) : null,
      supplier: l.supplierId
        ? (names.suppliers.get(l.supplierId) ?? null)
        : null,
      invoices: l.receipts
        .filter((r) => r.invoice)
        .map((r) => ({
          id: r.invoice!.id,
          prodataNo: r.invoice!.prodataNo,
          cents: toCents(r.amountEur),
        })),
      looseCents: l.receipts
        .filter((r) => !r.invoice)
        .reduce((a, r) => a + toCents(r.amountEur), 0),
      loanLine: l.loanLines[0] ?? null,
    }));
  }

  private async namesFor(
    rows: { partnerId: number | null; supplierId: number | null }[],
  ) {
    const pIds = [...new Set(rows.map((r) => r.partnerId).filter(Boolean))];
    const sIds = [...new Set(rows.map((r) => r.supplierId).filter(Boolean))];
    const [partners, suppliers] = await Promise.all([
      this.prisma.partner.findMany({
        where: { id: { in: pIds as number[] } },
        select: { id: true, name: true },
      }),
      this.prisma.supplier.findMany({
        where: { id: { in: sIds as number[] } },
        select: { id: true, name: true },
      }),
    ]);
    return {
      partners: new Map(partners.map((p) => [p.id, p])),
      suppliers: new Map(suppliers.map((s) => [s.id, s])),
    };
  }

  /** "Pagesat sipas furnitorit": newest first, bank and by hand. */
  async supplierPayments(take = 50) {
    const rows = await this.prisma.financeSupplierPayment.findMany({
      where: { cancelledAt: null, isOpening: false },
      orderBy: [{ paidOn: 'desc' }, { id: 'desc' }],
      take: Math.min(take, 200),
      include: { supplier: { select: { id: true, name: true } } },
    });
    return rows.map((p) => ({
      id: p.id,
      supplier: p.supplier,
      paidOn: isoDay(p.paidOn),
      amountCents: toCents(p.amountEur),
      source:
        p.source === FinanceReceiptSource.BANK_IMPORT ? 'banka' : 'me_dore',
      note: p.note,
    }));
  }

  // ---------- Import (7.2): upload → proposal → confirm ----------

  async imports(take = 20) {
    const rows = await this.prisma.financeBankImport.findMany({
      orderBy: { id: 'desc' },
      take,
      include: {
        bankAccount: { select: { id: true, name: true } },
        document: { select: { id: true, fileName: true } },
      },
    });
    return rows.map((i) => ({
      id: i.id,
      account: i.bankAccount,
      document: i.document,
      fromOn: isoDay(i.fromOn),
      toOn: isoDay(i.toOn),
      status: i.status.toLowerCase(),
      total: i.linesTotal,
      skipped: i.linesSkipped,
      linked: i.linesLinked,
      unlinked: i.linesUnlinked,
      createdAt: i.createdAt,
      confirmedAt: i.confirmedAt,
    }));
  }

  async propose(dto: ProposeBankImportDto, actor: FinanceUser) {
    const account = await this.prisma.financeBankAccount.findUnique({
      where: { id: dto.bankAccountId },
    });
    if (!account) throw new NotFoundException('Llogaria nuk u gjet');
    const { data, mimeType } = await this.documents.bytes(dto.documentId);
    const rows = await readFirstSheet(data, mimeType);
    if (!rows)
      throw new BadRequestException(
        'Ngarko Excel-in (.xlsx) nga Pro-Data. Një .xls i vjetër ruaje si .xlsx.',
      );
    const headers = await this.settings.get('bank_excel_headers');
    const parsed = parseBankRows(
      rows,
      headers as Parameters<typeof parseBankRows>[1],
    );
    if (!parsed.ok)
      throw new BadRequestException(
        `Nuk gjenden kolonat: ${parsed.missing.map((f) => FIELD_TEXT[f] ?? f).join(', ')}. Kontrollo që është «Regjistrimi i ekstraktit» nga Pro-Data.`,
      );
    if (parsed.lines.length === 0)
      throw new BadRequestException('Skedari nuk ka asnjë linjë banke.');

    const proposal = linkBankLines(
      parsed.lines,
      await this.linkContext(this.prisma, dto.bankAccountId),
    );
    const stored: StoredProposal = {
      lines: parsed.lines,
      problems: parsed.problems,
    };
    const id = await this.prisma.$transaction(async (tx) => {
      const imp = await tx.financeBankImport.create({
        data: {
          bankAccountId: dto.bankAccountId,
          documentId: dto.documentId,
          fromOn: dayDate(parsed.fromOn),
          toOn: dayDate(parsed.toOn),
          linesTotal: proposal.total,
          linesSkipped: proposal.skipped.length,
          linesLinked: proposal.linked,
          linesUnlinked: proposal.unlinked,
          status: FinanceImportStatus.PROPOSED,
          proposal: stored as unknown as Prisma.InputJsonValue,
          uploadedById: actor.id,
        },
      });
      await linkDocument(tx, dto.documentId, 'FinanceBankImport', imp.id);
      await financeAudit(tx, {
        tableName: 'FinanceBankImport',
        rowId: imp.id,
        action: 'bank_import.proposed',
        actorId: actor.id,
        after: {
          account: account.name,
          total: proposal.total,
          skipped: proposal.skipped.length,
          linked: proposal.linked,
          unlinked: proposal.unlinked,
        },
      });
      return imp.id;
    });
    return this.getImport(id);
  }

  /** A proposed import shows its links as they would be written now. */
  async getImport(id: number) {
    const imp = await this.prisma.financeBankImport.findUnique({
      where: { id },
      include: {
        bankAccount: { select: { id: true, name: true } },
        document: { select: { id: true, fileName: true } },
      },
    });
    if (!imp) throw new NotFoundException('Importi nuk u gjet');
    const stored = imp.proposal as unknown as StoredProposal | null;
    const base = {
      id: imp.id,
      account: imp.bankAccount,
      document: imp.document,
      fromOn: isoDay(imp.fromOn),
      toOn: isoDay(imp.toOn),
      status: imp.status.toLowerCase(),
      problems: stored?.problems ?? [],
    };
    if (imp.status !== FinanceImportStatus.PROPOSED || !stored) {
      return {
        ...base,
        total: imp.linesTotal,
        skipped: imp.linesSkipped,
        linked: imp.linesLinked,
        unlinked: imp.linesUnlinked,
        newPartners: [],
        lines: [],
      };
    }
    const p = linkBankLines(
      stored.lines,
      await this.linkContext(this.prisma, imp.bankAccountId),
    );
    return {
      ...base,
      total: p.total,
      skipped: p.skipped.length,
      linked: p.linked,
      unlinked: p.unlinked,
      newPartners: p.newPartners,
      lines: await this.present(p.lines),
    };
  }

  /** Proposal lines with names, for the confirm screen. */
  private async present(lines: LinkedLine[]) {
    const partnerIds = new Set<number>();
    const supplierIds = new Set<number>();
    const invoiceIds = new Set<number>();
    const loanIds = new Set<number>();
    for (const { link } of lines) {
      if (link.kind === 'receipt') {
        partnerIds.add(link.partnerId);
        link.allocations.forEach((a) => invoiceIds.add(a.invoiceId));
      }
      if (link.kind === 'supplier_payment') supplierIds.add(link.partnerId);
      if (link.kind === 'loan') loanIds.add(link.loanId);
    }
    const [partners, suppliers, invoices, loans] = await Promise.all([
      this.prisma.partner.findMany({
        where: { id: { in: [...partnerIds] } },
        select: { id: true, name: true },
      }),
      this.prisma.supplier.findMany({
        where: { id: { in: [...supplierIds] } },
        select: { id: true, name: true },
      }),
      this.prisma.invoice.findMany({
        where: { id: { in: [...invoiceIds] } },
        select: { id: true, prodataNo: true },
      }),
      this.prisma.financeLoan.findMany({
        where: { id: { in: [...loanIds] } },
        select: { id: true, bank: true },
      }),
    ]);
    const nameOf = <T extends { id: number }>(list: T[], id: number) =>
      list.find((x) => x.id === id) ?? null;
    return lines.map(({ line, link, state, via }) => ({
      rowNo: line.rowNo,
      prodataId: line.prodataId,
      valueOn: line.valueOn,
      subject: line.subject,
      accountCode: line.accountCode,
      accountName: line.accountName,
      description: line.description,
      reference: line.reference,
      inCents: line.inCents,
      outCents: line.outCents,
      state,
      via,
      kind: link.kind,
      reason: link.kind === 'unlinked' ? link.reason : null,
      partner:
        link.kind === 'receipt' ? nameOf(partners, link.partnerId) : null,
      supplier:
        link.kind === 'supplier_payment'
          ? nameOf(suppliers, link.partnerId)
          : null,
      loan: link.kind === 'loan' ? nameOf(loans, link.loanId) : null,
      invoices:
        link.kind === 'receipt'
          ? link.allocations.map((a) => ({
              id: a.invoiceId,
              prodataNo: nameOf(invoices, a.invoiceId)?.prodataNo ?? null,
              cents: a.cents,
            }))
          : [],
      looseCents: link.kind === 'receipt' ? link.unallocatedCents : 0,
    }));
  }

  /** "Konfirmo": the only step that writes lines, receipts, supplier
   *  payments and loan lines. Links are worked out again here. */
  async confirm(id: number, actor: FinanceUser) {
    const imp = await this.prisma.financeBankImport.findUnique({
      where: { id },
    });
    if (!imp) throw new NotFoundException('Importi nuk u gjet');
    if (imp.status !== FinanceImportStatus.PROPOSED)
      throw new ConflictException('Ky import është konfirmuar ose anuluar.');
    const stored = imp.proposal as unknown as StoredProposal;
    await this.prisma.$transaction(
      async (tx) => {
        // Lock the import row: two clicks on "Konfirmo" write once.
        await tx.$queryRaw`SELECT id FROM "FinanceBankImport" WHERE id = ${id} FOR UPDATE`;
        const again = await tx.financeBankImport.findUniqueOrThrow({
          where: { id },
          select: { status: true },
        });
        if (again.status !== FinanceImportStatus.PROPOSED)
          throw new ConflictException('Ky import është konfirmuar tashmë.');
        const p = linkBankLines(
          stored.lines,
          await this.linkContext(tx, imp.bankAccountId),
        );
        const paidLoanLines = new Set<number>();
        for (const l of p.lines) {
          const row = await tx.financeBankLine.create({
            data: {
              bankAccountId: imp.bankAccountId,
              importId: id,
              prodataId: l.line.prodataId,
              valueOn: dayDate(l.line.valueOn) as Date,
              txnType: l.line.txnType || null,
              accountCode: l.line.accountCode || null,
              accountName: l.line.accountName || null,
              subject: l.line.subject || null,
              employee: l.line.employee || null,
              description: l.line.description || null,
              reference: l.line.reference || null,
              inEur: fromCents(l.line.inCents),
              outEur: fromCents(l.line.outCents),
              location: l.line.location || null,
              linkState:
                l.state === 'unlinked'
                  ? FinanceBankLinkState.UNLINKED
                  : FinanceBankLinkState.AUTO,
            },
          });
          await this.writeLink(
            tx,
            row.id,
            l.line,
            l.link,
            actor,
            paidLoanLines,
          );
        }
        await tx.financeBankImport.update({
          where: { id },
          data: {
            status: FinanceImportStatus.CONFIRMED,
            confirmedById: actor.id,
            confirmedAt: new Date(),
            linesTotal: p.total,
            linesSkipped: p.skipped.length,
            linesLinked: p.linked,
            linesUnlinked: p.unlinked,
          },
        });
        await financeAudit(tx, {
          tableName: 'FinanceBankImport',
          rowId: id,
          action: 'bank_import.confirmed',
          actorId: actor.id,
          after: {
            total: p.total,
            skipped: p.skipped.length,
            linked: p.linked,
            unlinked: p.unlinked,
          },
        });
      },
      { timeout: 60_000 },
    );
    return this.getImport(id);
  }

  async cancelImport(id: number, dto: CancelDto, actor: FinanceUser) {
    const imp = await this.prisma.financeBankImport.findUnique({
      where: { id },
    });
    if (!imp) throw new NotFoundException('Importi nuk u gjet');
    if (imp.status !== FinanceImportStatus.PROPOSED)
      throw new ConflictException(
        'Vetëm një import i pakonfirmuar mund të anulohet.',
      );
    await this.prisma.$transaction(async (tx) => {
      await tx.financeBankImport.update({
        where: { id },
        data: { status: FinanceImportStatus.CANCELLED },
      });
      await financeAudit(tx, {
        tableName: 'FinanceBankImport',
        rowId: id,
        action: 'bank_import.cancelled',
        actorId: actor.id,
        note: dto.note.trim(),
      });
    });
    return this.getImport(id);
  }

  /**
   * Writes what a link means: receipts on invoices (and the rest as money
   * with no invoice), a supplier payment, or the loan line it pays.
   */
  private async writeLink(
    tx: Tx,
    lineId: number,
    line: BankLineIn,
    link: LineLink,
    actor: FinanceUser,
    paidLoanLines: Set<number>,
  ) {
    if (link.kind === 'unlinked') return;
    const paidOn = dayDate(line.valueOn) as Date;
    const note = [line.description, line.reference].filter(Boolean).join(' · ');
    const data: Prisma.FinanceBankLineUpdateInput = {
      linkKind: KIND_OF[link.kind],
    };
    if (link.kind === 'receipt') {
      data.partnerId = link.partnerId;
      for (const a of link.allocations)
        await tx.payment.create({
          data: {
            invoiceId: a.invoiceId,
            partnerId: link.partnerId,
            amountEur: fromCents(a.cents),
            paidAt: paidOn,
            note: note || null,
            source: FinanceReceiptSource.BANK_IMPORT,
            bankLineId: lineId,
            createdById: actor.id,
          },
        });
      if (link.unallocatedCents > 0)
        await tx.payment.create({
          data: {
            invoiceId: null,
            partnerId: link.partnerId,
            amountEur: fromCents(link.unallocatedCents),
            paidAt: paidOn,
            note: note || null,
            source: FinanceReceiptSource.BANK_IMPORT,
            bankLineId: lineId,
            createdById: actor.id,
          },
        });
    }
    if (link.kind === 'supplier_payment') {
      data.supplierId = link.partnerId;
      await tx.financeSupplierPayment.create({
        data: {
          supplierId: link.partnerId,
          paidOn,
          amountEur: fromCents(line.outCents),
          source: FinanceReceiptSource.BANK_IMPORT,
          bankLineId: lineId,
          note: note || null,
          createdById: actor.id,
        },
      });
    }
    if (link.kind === 'loan') {
      const loan = await tx.financeLoan.findUnique({
        where: { id: link.loanId },
        select: { planVersion: true },
      });
      const open = loan
        ? await tx.financeLoanLine.findMany({
            where: {
              loanId: link.loanId,
              planVersion: loan.planVersion,
              paidOn: null,
            },
          })
        : [];
      const match = matchLoanLine(
        open
          .filter((o) => !paidLoanLines.has(o.id))
          .map((o) => ({
            no: o.no,
            dueOn: isoDay(o.dueOn)!,
            paymentCents: toCents(o.paymentEur),
            interestCents: toCents(o.interestEur),
            principalCents: toCents(o.principalEur),
            balanceCents: toCents(o.balanceEur),
            paidOn: null,
          })),
        { valueOn: line.valueOn, amountCents: line.outCents },
      );
      const hit = match ? open.find((o) => o.no === match.no) : null;
      if (hit) {
        paidLoanLines.add(hit.id);
        await tx.financeLoanLine.update({
          where: { id: hit.id },
          data: { paidOn, bankLineId: lineId },
        });
      }
    }
    await tx.financeBankLine.update({ where: { id: lineId }, data });
  }

  /** Everything the linker needs, read once per proposal. */
  private async linkContext(
    db: Db,
    bankAccountId: number,
  ): Promise<LinkContext> {
    const [existing, partners, suppliers, loans, rules, plain, invoices] =
      await Promise.all([
        db.financeBankLine.findMany({
          where: { bankAccountId },
          select: { prodataId: true },
        }),
        db.partner.findMany({
          where: { prodataName: { not: null } },
          select: { id: true, prodataName: true },
        }),
        db.supplier.findMany({
          where: { prodataName: { not: null } },
          select: { id: true, prodataName: true },
        }),
        db.financeLoan.findMany({
          where: { active: true, cancelledAt: null },
          select: { id: true, bankSubject: true },
        }),
        db.financeLinkRule.findMany(),
        this.settings.get('bank_plain_accounts'),
        db.invoice.findMany({
          where: { cancelledAt: null, partnerId: { not: null } },
          include: invoiceWithPayments,
        }),
      ]);
    const learned: LearnedLink[] = rules.flatMap((r): LearnedLink[] => {
      const base = { accountCode: r.accountCode, subject: r.subject };
      if (r.linkKind === FinanceBankLinkKind.PLAIN)
        return [{ ...base, target: { kind: 'plain' } }];
      if (r.linkKind === FinanceBankLinkKind.LOAN && r.loanId)
        return [{ ...base, target: { kind: 'loan', loanId: r.loanId } }];
      if (r.linkKind === FinanceBankLinkKind.RECEIPT && r.partnerId)
        return [
          {
            ...base,
            target: {
              kind: 'partner',
              partnerKind: 'client',
              partnerId: r.partnerId,
            },
          },
        ];
      if (r.linkKind === FinanceBankLinkKind.SUPPLIER_PAYMENT && r.supplierId)
        return [
          {
            ...base,
            target: {
              kind: 'partner',
              partnerKind: 'supplier',
              partnerId: r.supplierId,
            },
          },
        ];
      return [];
    });
    return {
      existingIds: new Set(existing.map((e) => e.prodataId)),
      partners: [
        ...partners.map((p) => ({
          id: p.id,
          kind: 'client' as const,
          prodataName: p.prodataName,
        })),
        ...suppliers.map((s) => ({
          id: s.id,
          kind: 'supplier' as const,
          prodataName: s.prodataName,
        })),
      ],
      loans: loans.map((l) => ({
        id: l.id,
        names: l.bankSubject ? [l.bankSubject] : [],
        accountCodes: [],
      })),
      learned,
      plainAccountPrefixes: plain,
      openInvoices: invoices
        .map((i) => ({
          id: i.id,
          partnerId: i.partnerId as number,
          prodataNo: i.prodataNo,
          issuedOn: isoDay(i.issuedAt)!,
          leftCents: invoiceLeft(toInvoiceMoney(i)),
        }))
        .filter((i) => i.leftCents > 0),
    };
  }

  // ---------- "Lidh": linking a line by hand ----------

  async linkLine(id: number, dto: LinkBankLineDto, actor: FinanceUser) {
    const row = await this.prisma.financeBankLine.findUnique({
      where: { id },
    });
    if (!row) throw new NotFoundException('Linja nuk u gjet');
    if (row.linkState !== FinanceBankLinkState.UNLINKED)
      throw new ConflictException('Kjo linjë është e lidhur.');
    const inCents = toCents(row.inEur);
    const outCents = toCents(row.outEur);
    if (dto.kind === FinanceBankLinkKind.RECEIPT && inCents <= 0)
      throw new BadRequestException(
        'Një arkëtim nga klienti duhet të jetë para që hyjnë.',
      );
    if (
      (dto.kind === FinanceBankLinkKind.SUPPLIER_PAYMENT ||
        dto.kind === FinanceBankLinkKind.LOAN) &&
      outCents <= 0
    )
      throw new BadRequestException('Kjo duhet të jetë para që dalin.');

    const line: BankLineIn = {
      rowNo: 0,
      prodataId: row.prodataId,
      txnType: row.txnType ?? '',
      valueOn: isoDay(row.valueOn)!,
      accountCode: row.accountCode ?? '',
      accountName: row.accountName ?? '',
      subject: row.subject ?? '',
      employee: row.employee ?? '',
      description: row.description ?? '',
      reference: row.reference ?? '',
      inCents,
      outCents,
      location: row.location ?? '',
    };

    await this.prisma.$transaction(async (tx) => {
      let supplierId = dto.supplierId ?? null;
      if (
        dto.kind === FinanceBankLinkKind.SUPPLIER_PAYMENT &&
        !supplierId &&
        dto.newSupplierName?.trim()
      ) {
        const s = await tx.supplier.create({
          data: {
            name: dto.newSupplierName.trim(),
            prodataName: line.subject || null,
            country: 'Kosovo',
          },
        });
        supplierId = s.id;
        await financeAudit(tx, {
          tableName: 'Supplier',
          rowId: s.id,
          action: 'supplier.created',
          actorId: actor.id,
          after: { name: s.name, from: 'bank_line' },
        });
      }
      const link = await this.manualLink(tx, line, dto, supplierId);
      await this.writeLink(tx, id, line, link, actor, new Set());
      await tx.financeBankLine.update({
        where: { id },
        data: {
          linkState: FinanceBankLinkState.CONFIRMED,
          linkedById: actor.id,
          linkedAt: new Date(),
        },
      });
      if (dto.remember && (line.subject || line.accountCode)) {
        const target = {
          linkKind: dto.kind,
          partnerId: dto.kind === 'RECEIPT' ? (dto.partnerId ?? null) : null,
          supplierId: dto.kind === 'SUPPLIER_PAYMENT' ? supplierId : null,
          loanId: dto.kind === 'LOAN' ? (dto.loanId ?? null) : null,
          createdById: actor.id,
        };
        await tx.financeLinkRule.upsert({
          where: {
            accountCode_subject: {
              accountCode: line.accountCode,
              subject: line.subject,
            },
          },
          create: {
            accountCode: line.accountCode,
            subject: line.subject,
            ...target,
          },
          update: target,
        });
        // The register learns Pro-Data's spelling, so the next import links
        // by "Subjekti" too.
        if (line.subject && dto.kind === 'RECEIPT' && dto.partnerId)
          await tx.partner.updateMany({
            where: { id: dto.partnerId, prodataName: null },
            data: { prodataName: line.subject },
          });
        if (line.subject && dto.kind === 'SUPPLIER_PAYMENT' && supplierId)
          await tx.supplier.updateMany({
            where: { id: supplierId, prodataName: null },
            data: { prodataName: line.subject },
          });
      }
      await financeAudit(tx, {
        tableName: 'FinanceBankLine',
        rowId: id,
        action: 'bank_line.linked',
        actorId: actor.id,
        after: { ...dto, supplierId },
      });
    });
    return (await this.lines({ take: 500 })).find((l) => l.id === id);
  }

  /** The link a person chose, with a receipt spread over open invoices the
   *  same way the import does it. */
  private async manualLink(
    tx: Tx,
    line: BankLineIn,
    dto: LinkBankLineDto,
    supplierId: number | null,
  ): Promise<LineLink> {
    switch (dto.kind) {
      case FinanceBankLinkKind.PLAIN:
        return { kind: 'plain' };
      case FinanceBankLinkKind.LOAN: {
        const loan = dto.loanId
          ? await tx.financeLoan.findUnique({ where: { id: dto.loanId } })
          : null;
        if (!loan) throw new BadRequestException('Zgjidh kredinë');
        return { kind: 'loan', loanId: loan.id };
      }
      case FinanceBankLinkKind.SUPPLIER_PAYMENT: {
        const s = supplierId
          ? await tx.supplier.findUnique({ where: { id: supplierId } })
          : null;
        if (!s) throw new BadRequestException('Zgjidh furnitorin');
        return { kind: 'supplier_payment', partnerId: s.id };
      }
      case FinanceBankLinkKind.RECEIPT: {
        const p = dto.partnerId
          ? await tx.partner.findUnique({ where: { id: dto.partnerId } })
          : null;
        if (!p) throw new BadRequestException('Zgjidh klientin');
        const invoices = await tx.invoice.findMany({
          where: { cancelledAt: null, partnerId: p.id },
          include: invoiceWithPayments,
        });
        const proposal = linkBankLines([line], {
          existingIds: new Set(),
          partners: [],
          loans: [],
          plainAccountPrefixes: [],
          learned: [
            {
              accountCode: line.accountCode,
              subject: line.subject,
              target: {
                kind: 'partner',
                partnerKind: 'client',
                partnerId: p.id,
              },
            },
          ],
          openInvoices: invoices
            .map((i) => ({
              id: i.id,
              partnerId: p.id,
              prodataNo: i.prodataNo,
              issuedOn: isoDay(i.issuedAt)!,
              leftCents: invoiceLeft(toInvoiceMoney(i)) as Cents,
            }))
            .filter((i) => i.leftCents > 0),
        });
        return proposal.lines[0].link;
      }
      default:
        throw new BadRequestException('Lloji i lidhjes nuk njihet');
    }
  }

  /** Balance of every account on a day (for the forecast's start). */
  async balancesOn(day: string) {
    const accounts = await this.prisma.financeBankAccount.findMany({
      where: { active: true },
      include: {
        lines: { select: { valueOn: true, inEur: true, outEur: true } },
      },
    });
    return accounts.map((a) => ({
      id: a.id,
      cents: accountBalance(
        toCents(a.openingBalanceEur),
        isoDay(a.openingOn) ?? '0000-01-01',
        a.lines.map((l) => ({
          valueOn: isoDay(l.valueOn)!,
          inCents: toCents(l.inEur),
          outCents: toCents(l.outEur),
        })),
        day,
      ),
    }));
  }
}
