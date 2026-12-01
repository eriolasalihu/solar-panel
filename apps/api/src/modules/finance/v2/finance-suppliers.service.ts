import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  FinanceBillStatus,
  FinanceCreditDirection,
  FinanceReceiptSource,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { CancelDto } from './dto/contracts.dto';
import {
  CreateSupplierDto,
  SupplierBankAccountDto,
  SupplierCreditNoteDto,
  SupplierPaymentDto,
  UpdateSupplierFiscalDto,
  VerifyBankAccountDto,
} from './dto/money-out.dto';
import { fromCents, supplierLedger } from './engine';
import { financeAudit } from './finance-audit';
import { linkDocument } from './finance-bills.service';
import { loadSupplierInputs, supplierMoneyRow } from './finance-supplier-money';
import { FinanceUser } from './finance-v2.access';
import {
  dayDate,
  invoiceView,
  invoiceWithPayments,
  isoDay,
} from './finance-v2.money';

// Furnitorët and Furnitori · kartela (spec 6.3, 8.8). Money out is read per
// supplier (rule A-5): a payment lowers the supplier's balance, never a bill.

export const SUPPLIER_NOT_FOUND = 'Furnitori nuk u gjet';

const supplierSelect = {
  id: true,
  name: true,
  country: true,
  supplierType: true,
  status: true,
  nui: true,
  vatNo: true,
  address: true,
  prodataName: true,
  contactName: true,
  phone: true,
  email: true,
} satisfies Prisma.SupplierSelect;

@Injectable()
export class FinanceSuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Every supplier with its debt, sorted by debt (8.8), and the state of
   * its bank accounts for the "Llogaria bankare" column: verified when
   * every active account is verified, unverified when one is not, none.
   */
  async list() {
    const [suppliers, inputs, accounts] = await Promise.all([
      this.prisma.supplier.findMany({ select: supplierSelect }),
      loadSupplierInputs(this.prisma),
      this.prisma.financeSupplierBankAccount.findMany({
        where: { cancelledAt: null, active: true },
        select: { supplierId: true, verifiedAt: true },
      }),
    ]);
    const accountState = new Map<number, 'verified' | 'unverified'>();
    for (const a of accounts) {
      if (a.verifiedAt == null) accountState.set(a.supplierId, 'unverified');
      else if (!accountState.has(a.supplierId))
        accountState.set(a.supplierId, 'verified');
    }
    return suppliers
      .map((s) => ({
        ...s,
        bankAccountState: accountState.get(s.id) ?? ('none' as const),
        money: supplierMoneyRow(s.id, inputs.get(s.id)),
      }))
      .sort(
        (a, b) =>
          b.money.balanceCents - a.money.balanceCents ||
          a.name.localeCompare(b.name),
      );
  }

  /** The "Klientët" side of the switch: what each client still owes. */
  async clients() {
    const partners = await this.prisma.partner.findMany({
      select: {
        id: true,
        name: true,
        nui: true,
        prodataName: true,
        invoices: {
          where: { cancelledAt: null },
          include: invoiceWithPayments,
        },
      },
      orderBy: { name: 'asc' },
    });
    return partners
      .map((p) => {
        const views = p.invoices.map((i) => invoiceView(i));
        const last = p.invoices
          .flatMap((i) => i.payments)
          .sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime())[0];
        return {
          id: p.id,
          name: p.name,
          nui: p.nui,
          prodataName: p.prodataName,
          invoicesCount: views.length,
          invoicedCents: views.reduce((a, v) => a + v.grossCents, 0),
          receivedCents: views.reduce((a, v) => a + v.receivedCents, 0),
          leftCents: views.reduce((a, v) => a + v.leftCents, 0),
          lastReceiptOn: isoDay(last?.paidAt),
        };
      })
      .sort(
        (a, b) => b.leftCents - a.leftCents || a.name.localeCompare(b.name),
      );
  }

  /** Kartela: fiscal data, accounts, money and the ledger with "Mbuluar". */
  async get(id: number) {
    const s = await this.prisma.supplier.findUnique({
      where: { id },
      select: {
        ...supplierSelect,
        bankAccounts: {
          where: { cancelledAt: null },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!s) throw new NotFoundException(SUPPLIER_NOT_FOUND);
    const inputs = (await loadSupplierInputs(this.prisma, [id])).get(id) ?? {
      bills: [],
      creditNotes: [],
      payments: [],
    };
    const money = supplierMoneyRow(id, inputs);
    const ledger = supplierLedger(
      inputs.bills,
      inputs.creditNotes,
      inputs.payments,
    );
    const billNo = new Map(inputs.bills.map((b) => [b.id, b]));
    const noteNo = new Map(inputs.creditNotes.map((c) => [c.id, c]));
    const payOf = new Map(inputs.payments.map((p) => [p.id, p]));
    const verifiers = await this.prisma.user.findMany({
      where: {
        id: {
          in: s.bankAccounts.flatMap((a) =>
            a.verifiedById == null ? [] : [a.verifiedById],
          ),
        },
      },
      select: { id: true, fullName: true },
    });
    const nameOf = new Map(verifiers.map((u) => [u.id, u.fullName]));
    const cancelledBills = await this.prisma.financeBill.count({
      where: { supplierId: id, cancelledAt: { not: null } },
    });
    // "Përshkrimi" of the kartela: the bill's description and its project.
    const billText = new Map(
      (
        await this.prisma.financeBill.findMany({
          where: { supplierId: id },
          select: {
            id: true,
            description: true,
            project: { select: { title: true } },
          },
        })
      ).map((b) => [b.id, b]),
    );
    return {
      ...s,
      bankAccounts: s.bankAccounts.map((a) => ({
        id: a.id,
        iban: a.iban,
        bank: a.bank,
        active: a.active,
        verifiedAt: a.verifiedAt,
        verifiedBy:
          a.verifiedById == null
            ? null
            : { id: a.verifiedById, name: nameOf.get(a.verifiedById) ?? null },
        verifyNote: a.verifyNote,
      })),
      money,
      cancelledBills,
      ledger: ledger.map((r) => {
        if (r.kind === 'bill') {
          const b = billNo.get(r.billId as number);
          const t = billText.get(Number(r.billId));
          return {
            ...r,
            ref: b?.supplierNo ?? '',
            status: b?.status ?? null,
            description: t?.description ?? null,
            project: t?.project?.title ?? null,
          };
        }
        if (r.kind === 'credit_note') {
          const c = r.id != null ? noteNo.get(r.id as number) : undefined;
          return { ...r, ref: c?.number ?? '', billId: c?.billId ?? null };
        }
        const p = r.id != null ? payOf.get(r.id as number) : undefined;
        return {
          ...r,
          ref: p?.note ?? '',
          source:
            p?.source === FinanceReceiptSource.BANK_IMPORT
              ? 'banka'
              : 'me_dore',
        };
      }),
    };
  }

  // ---------- Register ----------

  async create(dto: CreateSupplierDto, actor: FinanceUser) {
    const name = dto.name.trim();
    const same = await this.prisma.supplier.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (same) throw new ConflictException('Ky furnitor ekziston');
    return this.prisma.$transaction(async (tx) => {
      const s = await tx.supplier.create({
        data: {
          name,
          supplierType: dto.supplierType ?? null,
          country: dto.country?.trim() || 'Kosovo',
        },
        select: supplierSelect,
      });
      await financeAudit(tx, {
        tableName: 'Supplier',
        rowId: s.id,
        action: 'supplier.created',
        actorId: actor.id,
        after: s,
      });
      return s;
    });
  }

  async updateFiscal(
    id: number,
    dto: UpdateSupplierFiscalDto,
    actor: FinanceUser,
  ) {
    const before = await this.prisma.supplier.findUnique({
      where: { id },
      select: supplierSelect,
    });
    if (!before) throw new NotFoundException(SUPPLIER_NOT_FOUND);
    const t = (v: string | null | undefined) =>
      v === undefined ? undefined : v?.trim() || null;
    await this.prisma.$transaction(async (tx) => {
      await tx.supplier.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name.trim() }),
          ...(dto.country !== undefined && { country: dto.country.trim() }),
          supplierType: dto.supplierType,
          status: dto.status,
          nui: t(dto.nui),
          vatNo: t(dto.vatNo),
          address: t(dto.address),
          prodataName: t(dto.prodataName),
        },
      });
      await financeAudit(tx, {
        tableName: 'Supplier',
        rowId: id,
        action: 'supplier.updated',
        actorId: actor.id,
        before,
        after: dto,
      });
    });
    return this.get(id);
  }

  // ---------- Bank accounts ----------

  async addBankAccount(
    id: number,
    dto: SupplierBankAccountDto,
    actor: FinanceUser,
  ) {
    await this.exists(id);
    const iban = dto.iban.replace(/\s+/g, '').toUpperCase();
    await this.prisma.$transaction(async (tx) => {
      const a = await tx.financeSupplierBankAccount.create({
        data: {
          supplierId: id,
          iban,
          bank: dto.bank?.trim() || null,
          createdById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceSupplierBankAccount',
        rowId: a.id,
        action: 'bank_account.created',
        actorId: actor.id,
        after: { supplierId: id, iban, bank: a.bank },
      });
    });
    return this.get(id);
  }

  /** "Shëno të verifikuar": no owner approval (8.8). */
  async verifyBankAccount(
    accountId: number,
    dto: VerifyBankAccountDto,
    actor: FinanceUser,
  ) {
    const a = await this.prisma.financeSupplierBankAccount.findUnique({
      where: { id: accountId },
    });
    if (!a || a.cancelledAt) throw new NotFoundException('Llogaria nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeSupplierBankAccount.update({
        where: { id: accountId },
        data: {
          verifiedAt: new Date(),
          verifiedById: actor.id,
          verifyNote: dto.note.trim(),
          updatedById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceSupplierBankAccount',
        rowId: accountId,
        action: 'bank_account.verified',
        actorId: actor.id,
        note: dto.note.trim(),
      });
    });
    return this.get(a.supplierId);
  }

  async cancelBankAccount(
    accountId: number,
    dto: CancelDto,
    actor: FinanceUser,
  ) {
    const a = await this.prisma.financeSupplierBankAccount.findUnique({
      where: { id: accountId },
    });
    if (!a || a.cancelledAt) throw new NotFoundException('Llogaria nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeSupplierBankAccount.update({
        where: { id: accountId },
        data: {
          active: false,
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelNote: dto.note.trim(),
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceSupplierBankAccount',
        rowId: accountId,
        action: 'bank_account.cancelled',
        actorId: actor.id,
        note: dto.note.trim(),
      });
    });
    return this.get(a.supplierId);
  }

  // ---------- Payments and credit notes ----------

  /** "Shto pagesë me dorë": phase 3 adds the ones from the bank. */
  async addPayment(id: number, dto: SupplierPaymentDto, actor: FinanceUser) {
    await this.exists(id);
    await this.prisma.$transaction(async (tx) => {
      const p = await tx.financeSupplierPayment.create({
        data: {
          supplierId: id,
          paidOn: dayDate(dto.paidOn)!,
          amountEur: fromCents(dto.amountCents),
          source: FinanceReceiptSource.MANUAL,
          isOpening: dto.isOpening ?? false,
          note: dto.note?.trim() || null,
          createdById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceSupplierPayment',
        rowId: p.id,
        action: 'supplier_payment.created',
        actorId: actor.id,
        after: { ...dto, supplierId: id },
      });
    });
    return this.get(id);
  }

  async cancelPayment(paymentId: number, dto: CancelDto, actor: FinanceUser) {
    const p = await this.prisma.financeSupplierPayment.findUnique({
      where: { id: paymentId },
    });
    if (!p || p.cancelledAt) throw new NotFoundException('Pagesa nuk u gjet');
    if (p.source === FinanceReceiptSource.BANK_IMPORT)
      throw new ConflictException(
        'Pagesa erdhi nga banka: ndryshoje lidhjen e linjës së bankës',
      );
    await this.prisma.$transaction(async (tx) => {
      await tx.financeSupplierPayment.update({
        where: { id: paymentId },
        data: {
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelNote: dto.note.trim(),
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceSupplierPayment',
        rowId: paymentId,
        action: 'supplier_payment.cancelled',
        actorId: actor.id,
        note: dto.note.trim(),
      });
    });
    return this.get(p.supplierId);
  }

  /** A credit note from the supplier, on a bill or on the account. */
  async addCreditNote(
    id: number,
    dto: SupplierCreditNoteDto,
    actor: FinanceUser,
  ) {
    await this.exists(id);
    if (dto.billId) {
      const bill = await this.prisma.financeBill.findFirst({
        where: { id: dto.billId, supplierId: id, cancelledAt: null },
        select: { id: true },
      });
      if (!bill)
        throw new NotFoundException('Fatura nuk është e këtij furnitori');
    }
    await this.prisma.$transaction(async (tx) => {
      const note = await tx.financeCreditNote.create({
        data: {
          direction: FinanceCreditDirection.FROM_SUPPLIER,
          number: dto.number.trim(),
          supplierId: id,
          billId: dto.billId ?? null,
          issuedOn: dayDate(dto.issuedOn)!,
          grossEur: fromCents(dto.grossCents),
          netEur: dto.netCents != null ? fromCents(dto.netCents) : null,
          note: dto.note?.trim() || null,
          createdById: actor.id,
        },
      });
      if (dto.billId)
        await tx.financeBill.updateMany({
          where: { id: dto.billId, status: FinanceBillStatus.PRITET_NOTE },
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
        after: { ...dto, supplierId: id },
      });
    });
    return this.get(id);
  }

  async cancelCreditNote(noteId: number, dto: CancelDto, actor: FinanceUser) {
    const c = await this.prisma.financeCreditNote.findUnique({
      where: { id: noteId },
    });
    if (!c || c.cancelledAt) throw new NotFoundException('Nota nuk u gjet');
    await this.prisma.$transaction(async (tx) => {
      await tx.financeCreditNote.update({
        where: { id: noteId },
        data: {
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelNote: dto.note.trim(),
        },
      });
      // A bill closed by this note waits for a credit note again.
      if (c.billId) {
        const left = await tx.financeCreditNote.count({
          where: { billId: c.billId, cancelledAt: null },
        });
        if (left === 0)
          await tx.financeBill.updateMany({
            where: { id: c.billId, status: FinanceBillStatus.MBYLLUR_ME_NOTE },
            data: { status: FinanceBillStatus.PRITET_NOTE },
          });
      }
      await financeAudit(tx, {
        tableName: 'FinanceCreditNote',
        rowId: noteId,
        action: 'credit_note.cancelled',
        actorId: actor.id,
        note: dto.note.trim(),
      });
    });
    return { ok: true };
  }

  private async exists(id: number) {
    const s = await this.prisma.supplier.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!s) throw new NotFoundException(SUPPLIER_NOT_FOUND);
  }

  /** For the "Ku shkon" pickers and the supplier select of a new bill. */
  async options() {
    return this.prisma.supplier.findMany({
      select: { id: true, name: true, nui: true, supplierType: true },
      orderBy: { name: 'asc' },
    });
  }
}
