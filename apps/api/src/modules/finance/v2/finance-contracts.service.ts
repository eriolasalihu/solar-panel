import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  FinanceContractStatus,
  FinanceContractType,
  FinanceInstallmentSignal,
  FinanceInstallmentWorkflow,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import {
  CancelDto,
  CreateAnnexDto,
  CreateContractDto,
  CreateGuaranteeDto,
  InstallmentPlanDto,
  UpdateContractDto,
} from './dto/contracts.dto';
import {
  checkPlan,
  contractGrossWithAnnexes,
  fromCents,
  grossFromNet,
  PlanCheck,
  signalMakesReady,
  SignalEvent,
  toCents,
} from './engine';
import { financeAudit } from './finance-audit';
import { financaV2Enabled, FinanceUser } from './finance-v2.access';
import {
  dayDate,
  installmentView,
  invoiceView,
  invoiceWithPayments,
  isoDay,
} from './finance-v2.money';

export const CONTRACT_NOT_FOUND = 'Kontrata nuk u gjet';
export const INSTALLMENT_NOT_FOUND = 'Kësti nuk u gjet';
export const GUARANTEE_NOT_FOUND = 'Garancia nuk u gjet';
const DAY_MS = 86_400_000;
const PLAN_TEXT: Record<string, string> = {
  shares_not_100: 'Pjesët e kësteve duhet të bëjnë 100%',
  amounts_not_contract:
    'Shumat e kësteve duhet të bëjnë vlerën e kontratës me TVSH (me anekset)',
};

const contractInclude = {
  partner: { select: { id: true, name: true } },
  supplier: { select: { id: true, name: true } },
  project: { select: { id: true, title: true, code: true } },
  annexes: { where: { cancelledAt: null }, orderBy: { no: 'asc' } },
  installments: {
    where: { cancelledAt: null },
    orderBy: { no: 'asc' },
    include: {
      invoices: {
        include: invoiceWithPayments,
        orderBy: { issuedAt: 'asc' },
      },
    },
  },
} satisfies Prisma.FinanceContractInclude;

type ContractRow = Prisma.FinanceContractGetPayload<{
  include: typeof contractInclude;
}>;

const planOf = (c: Pick<ContractRow, 'grossEur' | 'vatBp' | 'annexes'>) => ({
  grossCents: toCents(c.grossEur),
  vatBp: c.vatBp,
  annexNetChangesCents: c.annexes.map((a) => toCents(a.netChangeEur)),
});

/** Whole days from today (UTC day) to a DATE column; null without a date. */
const daysUntil = (d: Date | null) => {
  if (!d) return null;
  const today = Date.parse(new Date().toISOString().slice(0, 10));
  return Math.round((d.getTime() - today) / 86_400_000);
};

const refusePlan = (check: PlanCheck) => {
  if (!check.ok)
    throw new BadRequestException(
      check.problems.map((p) => PLAN_TEXT[p]).join('. '),
    );
};

@Injectable()
export class FinanceContractsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- Reading ----------

  /** The contract as the screens need it; every number from the engine. */
  view(c: ContractRow) {
    const plan = planOf(c);
    const installments = c.installments.map((k) => ({
      id: k.id,
      no: k.no,
      label: k.label,
      shareBp: k.shareBp,
      signal: k.signal,
      phaseRef: k.phaseRef,
      expectedOn: isoDay(k.expectedOn),
      readyAt: k.readyAt,
      readySource: k.readySource,
      invoiceRequestedAt: k.invoiceRequestedAt,
      invoices: k.invoices.map((i) => ({
        id: i.id,
        prodataNo: i.prodataNo,
        issuedOn: isoDay(i.issuedAt),
        ...invoiceView(i),
      })),
      ...installmentView(k),
    }));
    const grossWithAnnexesCents = contractGrossWithAnnexes(plan);
    const invoicedCents = installments.reduce(
      (a, k) => a + k.invoicedGrossCents,
      0,
    );
    const receivedCents = installments.reduce((a, k) => a + k.receivedCents, 0);
    const planCheck = checkPlan(
      plan,
      installments.map((k) => ({
        shareBp: k.shareBp,
        amountGrossCents: k.amountGrossCents,
      })),
    );
    return {
      id: c.id,
      type: c.type,
      number: c.number,
      status: c.status,
      partner: c.partner,
      supplier: c.supplier,
      project: c.project,
      netCents: toCents(c.netEur),
      vatBp: c.vatBp,
      grossCents: toCents(c.grossEur),
      netWithAnnexesCents:
        toCents(c.netEur) +
        c.annexes.reduce((a, x) => a + toCents(x.netChangeEur), 0),
      grossWithAnnexesCents,
      signedOn: isoDay(c.signedOn),
      endsOn: isoDay(c.endsOn),
      terms: c.terms,
      annexes: c.annexes.map((a) => ({
        id: a.id,
        no: a.no,
        signedOn: isoDay(a.signedOn),
        netChangeCents: toCents(a.netChangeEur),
        note: a.note,
      })),
      installments,
      invoicedCents,
      receivedCents,
      notInvoicedCents: Math.max(0, grossWithAnnexesCents - invoicedCents),
      paidInstallments: installments.filter((k) => k.status === 'paguar')
        .length,
      planOk: c.type !== FinanceContractType.CLIENT || planCheck.ok,
      planProblems:
        c.type === FinanceContractType.CLIENT ? planCheck.problems : [],
    };
  }

  async list(type?: FinanceContractType) {
    const rows = await this.prisma.financeContract.findMany({
      where: { cancelledAt: null, ...(type ? { type } : {}) },
      include: contractInclude,
      orderBy: [{ signedOn: 'desc' }, { id: 'desc' }],
    });
    return rows.map((c) => this.view(c));
  }

  async get(id: number) {
    const c = await this.prisma.financeContract.findFirst({
      where: { id, cancelledAt: null },
      include: contractInclude,
    });
    if (!c) throw new NotFoundException(CONTRACT_NOT_FOUND);
    return this.view(c);
  }

  /**
   * "Historiku" of a contract (rule A-8): every audit row of the contract,
   * its annexes, its këste (cancelled ones too), their invoices and the
   * payments on them, newest first, with who did it.
   */
  async history(id: number) {
    const c = await this.prisma.financeContract.findFirst({
      where: { id, cancelledAt: null },
      select: {
        id: true,
        annexes: { select: { id: true } },
        guarantees: { select: { id: true } },
        installments: {
          select: {
            id: true,
            invoices: {
              select: { id: true, payments: { select: { id: true } } },
            },
          },
        },
      },
    });
    if (!c) throw new NotFoundException(CONTRACT_NOT_FOUND);
    const ids = (list: { id: number }[]) => list.map((r) => String(r.id));
    const invoices = c.installments.flatMap((i) => i.invoices);
    const rows = await this.prisma.financeAudit.findMany({
      where: {
        OR: [
          { tableName: 'FinanceContract', rowId: String(c.id) },
          { tableName: 'FinanceContractAnnex', rowId: { in: ids(c.annexes) } },
          { tableName: 'FinanceGuarantee', rowId: { in: ids(c.guarantees) } },
          {
            tableName: 'FinanceInstallment',
            rowId: { in: ids(c.installments) },
          },
          { tableName: 'Invoice', rowId: { in: ids(invoices) } },
          {
            tableName: 'Payment',
            rowId: { in: ids(invoices.flatMap((i) => i.payments)) },
          },
        ],
      },
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      take: 200,
    });
    const actorIds = [
      ...new Set(rows.flatMap((r) => (r.actorId == null ? [] : [r.actorId]))),
    ];
    const users = await this.prisma.user.findMany({
      where: { id: { in: actorIds } },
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

  // ---------- Writing ----------

  async create(dto: CreateContractDto, actor: FinanceUser) {
    const vatBp = dto.vatBp ?? 1800;
    const grossCents = grossFromNet(dto.netCents, vatBp);
    let partnerId = dto.partnerId ?? null;
    if (dto.type === FinanceContractType.CLIENT) {
      if (!dto.projectId)
        throw new BadRequestException('Kontrata me klientin ka një projekt');
      const project = await this.prisma.project.findUnique({
        where: { id: dto.projectId },
        select: { partnerId: true },
      });
      if (!project) throw new NotFoundException('Projekti nuk u gjet');
      partnerId ??= project.partnerId;
      const plan = dto.installments ?? [];
      if (plan.length > 0)
        refusePlan(
          checkPlan(
            { grossCents, vatBp, annexNetChangesCents: [] },
            plan.map((k) => ({
              shareBp: k.shareBp ?? null,
              amountGrossCents: k.amountGrossCents,
            })),
          ),
        );
    } else if (dto.installments?.length) {
      throw new BadRequestException('Vetëm kontrata me klientin ka këste');
    }

    const id = await this.prisma.$transaction(async (tx) => {
      const number = dto.number?.trim() || (await this.nextNumber(tx));
      const created = await tx.financeContract
        .create({
          data: {
            type: dto.type,
            number,
            projectId: dto.projectId ?? null,
            partnerId,
            supplierId: dto.supplierId ?? null,
            netEur: fromCents(dto.netCents),
            vatBp,
            grossEur: fromCents(grossCents),
            signedOn: dayDate(dto.signedOn),
            endsOn: dayDate(dto.endsOn),
            status:
              dto.status ??
              (dto.signedOn
                ? FinanceContractStatus.ACTIVE
                : FinanceContractStatus.DRAFT),
            terms: dto.terms?.trim() || null,
            createdById: actor.id,
            installments: {
              create: (dto.installments ?? []).map((k, i) =>
                this.installmentData(k, i + 1, actor.id),
              ),
            },
          },
        })
        .catch(this.uniqueNumber);
      await financeAudit(tx, {
        tableName: 'FinanceContract',
        rowId: created.id,
        action: 'contract.created',
        actorId: actor.id,
        projectId: created.projectId,
        after: { ...dto, number },
      });
      if (created.signedOn)
        await this.applySignal(
          tx,
          { contractId: created.id },
          { kind: 'signed' },
          'signing',
          actor.id,
        );
      return created.id;
    });
    return this.get(id);
  }

  async update(id: number, dto: UpdateContractDto, actor: FinanceUser) {
    const before = await this.prisma.financeContract.findFirst({
      where: { id, cancelledAt: null },
      include: contractInclude,
    });
    if (!before) throw new NotFoundException(CONTRACT_NOT_FOUND);
    const vatBp = dto.vatBp ?? before.vatBp;
    const netCents = dto.netCents ?? toCents(before.netEur);
    const grossCents = grossFromNet(netCents, vatBp);
    const valueChanged = grossCents !== toCents(before.grossEur);
    if (
      valueChanged &&
      before.type === FinanceContractType.CLIENT &&
      before.installments.length > 0
    ) {
      // The plan must keep adding up: change the value and the plan together.
      throw new BadRequestException(
        'Vlera e kontratës ndryshon me aneks, ose ndrysho edhe planin e kësteve',
      );
    }
    const newlySigned = !before.signedOn && !!dto.signedOn;
    await this.prisma.$transaction(async (tx) => {
      await tx.financeContract
        .update({
          where: { id },
          data: {
            number: dto.number?.trim() || undefined,
            netEur: fromCents(netCents),
            vatBp,
            grossEur: fromCents(grossCents),
            signedOn:
              dto.signedOn === undefined ? undefined : dayDate(dto.signedOn),
            endsOn: dto.endsOn === undefined ? undefined : dayDate(dto.endsOn),
            status:
              dto.status ??
              (newlySigned && before.status === FinanceContractStatus.DRAFT
                ? FinanceContractStatus.ACTIVE
                : undefined),
            terms:
              dto.terms === undefined ? undefined : dto.terms?.trim() || null,
            updatedById: actor.id,
          },
        })
        .catch(this.uniqueNumber);
      await financeAudit(tx, {
        tableName: 'FinanceContract',
        rowId: id,
        action: 'contract.updated',
        actorId: actor.id,
        projectId: before.projectId,
        before: this.view(before),
        after: dto,
      });
      if (newlySigned)
        await this.applySignal(
          tx,
          { contractId: id },
          { kind: 'signed' },
          'signing',
          actor.id,
        );
    });
    return this.get(id);
  }

  /**
   * Saves the payment plan. Këste that have an invoice keep their amount and
   * cannot be dropped; a dropped këst without one is cancelled, not deleted.
   */
  async replacePlan(
    id: number,
    plan: InstallmentPlanDto[],
    actor: FinanceUser,
  ) {
    const c = await this.prisma.financeContract.findFirst({
      where: { id, cancelledAt: null },
      include: contractInclude,
    });
    if (!c) throw new NotFoundException(CONTRACT_NOT_FOUND);
    if (c.type !== FinanceContractType.CLIENT)
      throw new BadRequestException('Vetëm kontrata me klientin ka këste');
    refusePlan(
      checkPlan(
        planOf(c),
        plan.map((k) => ({
          shareBp: k.shareBp ?? null,
          amountGrossCents: k.amountGrossCents,
        })),
      ),
    );
    const existing = new Map(c.installments.map((k) => [k.id, k]));
    const kept = new Set(plan.filter((k) => k.id != null).map((k) => k.id));
    for (const k of plan) {
      if (k.id != null && !existing.has(k.id))
        throw new NotFoundException(INSTALLMENT_NOT_FOUND);
      const old = k.id != null ? existing.get(k.id) : undefined;
      const invoiced = old?.invoices.some((i) => i.cancelledAt == null);
      if (old && invoiced && toCents(old.amountGrossEur) !== k.amountGrossCents)
        throw new ConflictException(
          `${old.label} ka faturë: shuma e tij nuk ndryshon më`,
        );
    }
    for (const old of c.installments) {
      if (!kept.has(old.id) && old.invoices.some((i) => i.cancelledAt == null))
        throw new ConflictException(
          `${old.label} ka faturë: nuk hiqet nga plani`,
        );
    }

    await this.prisma.$transaction(async (tx) => {
      // Numbers are rewritten in plan order; park them first so the
      // (contractId, no) unique index never sees two equal numbers.
      for (const old of c.installments)
        await tx.financeInstallment.update({
          where: { id: old.id },
          data: { no: 1000 + old.no },
        });
      for (const old of c.installments.filter((k) => !kept.has(k.id)))
        await tx.financeInstallment.update({
          where: { id: old.id },
          data: {
            no: -old.id,
            cancelledAt: new Date(),
            cancelledById: actor.id,
            cancelNote: 'Hequr nga plani',
          },
        });
      for (const [i, k] of plan.entries()) {
        if (k.id != null) {
          await tx.financeInstallment.update({
            where: { id: k.id },
            data: {
              no: i + 1,
              label: k.label.trim(),
              shareBp: k.shareBp ?? null,
              amountGrossEur: fromCents(k.amountGrossCents),
              signal: k.signal,
              phaseRef:
                k.signal === 'PHASE' ? k.phaseRef?.trim() || null : null,
              expectedOn: dayDate(k.expectedOn),
              updatedById: actor.id,
            },
          });
        } else {
          await tx.financeInstallment.create({
            data: {
              contractId: id,
              ...this.installmentData(k, i + 1, actor.id),
            },
          });
        }
      }
      await financeAudit(tx, {
        tableName: 'FinanceContract',
        rowId: id,
        action: 'contract.plan',
        actorId: actor.id,
        projectId: c.projectId,
        before: c.installments.map((k) => ({
          id: k.id,
          label: k.label,
          shareBp: k.shareBp,
          amountGrossEur: k.amountGrossEur,
        })),
        after: plan,
      });
      // A këst whose signal already came (signed contract) is ready at once.
      if (c.signedOn)
        await this.applySignal(
          tx,
          { contractId: id },
          { kind: 'signed' },
          'signing',
          actor.id,
        );
    });
    return this.get(id);
  }

  async addAnnex(id: number, dto: CreateAnnexDto, actor: FinanceUser) {
    const c = await this.prisma.financeContract.findFirst({
      where: { id, cancelledAt: null },
      include: {
        annexes: true,
        installments: { where: { cancelledAt: null } },
      },
    });
    if (!c) throw new NotFoundException(CONTRACT_NOT_FOUND);
    await this.prisma.$transaction(async (tx) => {
      const no = c.annexes.reduce((m, a) => Math.max(m, a.no), 0) + 1;
      const annex = await tx.financeContractAnnex.create({
        data: {
          contractId: id,
          no,
          signedOn: dayDate(dto.signedOn),
          netChangeEur: fromCents(dto.netChangeCents),
          note: dto.note?.trim() || null,
          createdById: actor.id,
        },
      });
      if (dto.addInstallmentSignal && c.type === FinanceContractType.CLIENT) {
        await tx.financeInstallment.create({
          data: {
            contractId: id,
            no: c.installments.reduce((m, k) => Math.max(m, k.no), 0) + 1,
            label: `Aneks ${no}`,
            shareBp: null,
            amountGrossEur: fromCents(
              grossFromNet(dto.netChangeCents, c.vatBp),
            ),
            signal: dto.addInstallmentSignal,
            createdById: actor.id,
          },
        });
      }
      await financeAudit(tx, {
        tableName: 'FinanceContractAnnex',
        rowId: annex.id,
        action: 'annex.created',
        actorId: actor.id,
        projectId: c.projectId,
        after: dto,
      });
    });
    return this.get(id);
  }

  async cancel(id: number, dto: CancelDto, actor: FinanceUser) {
    const c = await this.prisma.financeContract.findFirst({
      where: { id, cancelledAt: null },
      include: contractInclude,
    });
    if (!c) throw new NotFoundException(CONTRACT_NOT_FOUND);
    if (
      c.installments.some((k) => k.invoices.some((i) => i.cancelledAt == null))
    )
      throw new ConflictException(
        'Kontrata ka fatura: anuloni më parë faturat',
      );
    await this.prisma.$transaction(async (tx) => {
      await tx.financeContract.update({
        where: { id },
        data: {
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelNote: dto.note.trim(),
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceContract',
        rowId: id,
        action: 'contract.cancelled',
        actorId: actor.id,
        projectId: c.projectId,
        note: dto.note,
      });
    });
  }

  // ---------- Bank guarantees (spec 8.7, D-8) ----------

  private guaranteeView(
    g: Prisma.FinanceGuaranteeGetPayload<{
      include: {
        contract: {
          select: {
            id: true;
            number: true;
            partner: { select: { id: true; name: true } };
            project: { select: { id: true; title: true; code: true } };
          };
        };
      };
    }>,
    reminderDays: number,
  ) {
    const left = daysUntil(g.expiresOn);
    return {
      id: g.id,
      contract: g.contract,
      bankName: g.bankName,
      kind: g.kind,
      amountCents: toCents(g.amountEur),
      issuedOn: isoDay(g.issuedOn),
      expiresOn: isoDay(g.expiresOn),
      note: g.note,
      daysLeft: left,
      /** active · expiring (within the reminder days) · expired */
      state:
        left == null || left > reminderDays
          ? ('active' as const)
          : left >= 0
            ? ('expiring' as const)
            : ('expired' as const),
    };
  }

  private guaranteeInclude = {
    contract: {
      select: {
        id: true,
        number: true,
        partner: { select: { id: true, name: true } },
        project: { select: { id: true, title: true, code: true } },
      },
    },
  } satisfies Prisma.FinanceGuaranteeInclude;

  /** Every recorded guarantee, or one contract's (none cancelled). */
  async guarantees(reminderDays: number, contractId?: number) {
    if (contractId != null) await this.exists(contractId);
    const rows = await this.prisma.financeGuarantee.findMany({
      where: {
        cancelledAt: null,
        contract: { cancelledAt: null },
        ...(contractId != null ? { contractId } : {}),
      },
      include: this.guaranteeInclude,
      orderBy: [{ expiresOn: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
    });
    return rows.map((g) => this.guaranteeView(g, reminderDays));
  }

  async addGuarantee(
    contractId: number,
    dto: CreateGuaranteeDto,
    actor: FinanceUser,
    reminderDays: number,
  ) {
    const c = await this.exists(contractId);
    if (dto.issuedOn && dto.expiresOn && dto.expiresOn < dto.issuedOn)
      throw new BadRequestException(
        'Data e skadimit vjen pas datës së lëshimit',
      );
    await this.prisma.$transaction(async (tx) => {
      const g = await tx.financeGuarantee.create({
        data: {
          contractId,
          bankName: dto.bankName.trim(),
          kind: dto.kind.trim(),
          amountEur: fromCents(dto.amountCents),
          issuedOn: dayDate(dto.issuedOn),
          expiresOn: dayDate(dto.expiresOn),
          note: dto.note?.trim() || null,
          createdById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceGuarantee',
        rowId: g.id,
        action: 'guarantee.created',
        actorId: actor.id,
        projectId: c.projectId,
        after: dto,
      });
    });
    return this.guarantees(reminderDays, contractId);
  }

  async cancelGuarantee(
    id: number,
    dto: CancelDto,
    actor: FinanceUser,
    reminderDays: number,
  ) {
    const g = await this.prisma.financeGuarantee.findFirst({
      where: { id, cancelledAt: null },
      include: { contract: { select: { projectId: true } } },
    });
    if (!g) throw new NotFoundException(GUARANTEE_NOT_FOUND);
    await this.prisma.$transaction(async (tx) => {
      await tx.financeGuarantee.update({
        where: { id },
        data: {
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelNote: dto.note.trim(),
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceGuarantee',
        rowId: id,
        action: 'guarantee.cancelled',
        actorId: actor.id,
        projectId: g.contract.projectId,
        note: dto.note,
      });
    });
    return this.guarantees(reminderDays, g.contractId);
  }

  /**
   * "Alarmet e kontratave" (spec 8.7): one alarm per contract whose end, or
   * guarantee whose expiry, falls within the next `reminderDays` days.
   * One alarm per item; no second or third reminder.
   */
  async alarms(reminderDays: number) {
    const today = dayDate(new Date().toISOString().slice(0, 10))!;
    const until = new Date(today.getTime() + reminderDays * DAY_MS);
    const window = { gte: today, lte: until };
    const [contracts, guarantees] = await Promise.all([
      this.prisma.financeContract.findMany({
        where: {
          cancelledAt: null,
          status: { not: FinanceContractStatus.FINISHED },
          endsOn: window,
        },
        select: {
          id: true,
          number: true,
          type: true,
          endsOn: true,
          partner: { select: { name: true } },
          supplier: { select: { name: true } },
          project: { select: { title: true } },
        },
      }),
      this.prisma.financeGuarantee.findMany({
        where: {
          cancelledAt: null,
          contract: { cancelledAt: null },
          expiresOn: window,
        },
        include: this.guaranteeInclude,
      }),
    ]);
    return [
      ...contracts.map((c) => ({
        kind: 'contract_ends' as const,
        on: isoDay(c.endsOn)!,
        daysLeft: daysUntil(c.endsOn)!,
        contractId: c.id,
        contractNumber: c.number,
        guaranteeId: null,
        title: c.partner?.name ?? c.supplier?.name ?? c.number,
        detail: c.project?.title ?? null,
      })),
      ...guarantees.map((g) => ({
        kind: 'guarantee_expires' as const,
        on: isoDay(g.expiresOn)!,
        daysLeft: daysUntil(g.expiresOn)!,
        contractId: g.contract.id,
        contractNumber: g.contract.number,
        guaranteeId: g.id,
        title: g.kind,
        detail: `${g.bankName} · ${g.contract.partner?.name ?? g.contract.number}`,
      })),
    ].sort((a, b) => a.on.localeCompare(b.on));
  }

  private async exists(id: number) {
    const c = await this.prisma.financeContract.findFirst({
      where: { id, cancelledAt: null },
      select: { id: true, projectId: true },
    });
    if (!c) throw new NotFoundException(CONTRACT_NOT_FOUND);
    return c;
  }

  // ---------- Këste: signals, "Faturo", expected date ----------

  async setExpected(
    installmentId: number,
    expectedOn: string | null,
    actor: FinanceUser,
  ) {
    const k = await this.installment(installmentId);
    await this.prisma.$transaction(async (tx) => {
      await tx.financeInstallment.update({
        where: { id: k.id },
        data: { expectedOn: dayDate(expectedOn), updatedById: actor.id },
      });
      await financeAudit(tx, {
        tableName: 'FinanceInstallment',
        rowId: k.id,
        action: 'installment.expected',
        actorId: actor.id,
        projectId: k.contract.projectId,
        before: { expectedOn: isoDay(k.expectedOn) },
        after: { expectedOn },
      });
    });
    return this.get(k.contractId);
  }

  /** An owner marks a planned këst ready (signal MANUAL, or any signal). */
  async markReady(installmentId: number, actor: FinanceUser) {
    const k = await this.installment(installmentId);
    if (k.workflow !== FinanceInstallmentWorkflow.PLANIFIKUAR)
      throw new ConflictException('Kësti nuk është më i planifikuar');
    await this.prisma.$transaction((tx) =>
      this.applySignal(
        tx,
        { installmentId: k.id },
        { kind: 'manual' },
        'manual',
        actor.id,
      ),
    );
    return this.get(k.contractId);
  }

  /**
   * "Faturo": the këst goes to Erza (Për faturim). Sot shows her the task
   * until an invoice is saved on the këst.
   */
  async faturo(installmentId: number, actor: FinanceUser) {
    const k = await this.installment(installmentId);
    if (k.workflow !== FinanceInstallmentWorkflow.GATI)
      throw new ConflictException(
        'Vetëm një këst "Gati për faturim" faturohet',
      );
    await this.prisma.$transaction(async (tx) => {
      await tx.financeInstallment.update({
        where: { id: k.id },
        data: {
          workflow: FinanceInstallmentWorkflow.PER_FATURIM,
          invoiceRequestedById: actor.id,
          invoiceRequestedAt: new Date(),
          updatedById: actor.id,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceInstallment',
        rowId: k.id,
        action: 'installment.faturo',
        actorId: actor.id,
        projectId: k.contract.projectId,
        before: { workflow: k.workflow },
        after: { workflow: FinanceInstallmentWorkflow.PER_FATURIM },
      });
    });
    return this.get(k.contractId);
  }

  /**
   * A phase of a project is done (Terreni or the Projektet checklist): the
   * linked planned këste become "Gati për faturim". Called inside the
   * caller's transaction, so it commits with the phase change.
   */
  async onPhaseDone(
    tx: Prisma.TransactionClient,
    projectId: number,
    phaseRef: string,
    actorId: number | null,
  ) {
    // Nothing is written to the finance tables while FINANCA_V2 is off.
    if (!financaV2Enabled()) return;
    return this.applySignal(
      tx,
      { projectId },
      { kind: 'phase_done', phaseRef },
      phaseRef,
      actorId,
    );
  }

  private async applySignal(
    tx: Prisma.TransactionClient,
    scope: { contractId?: number; projectId?: number; installmentId?: number },
    event: SignalEvent,
    source: string,
    actorId: number | null,
  ) {
    const candidates = await tx.financeInstallment.findMany({
      where: {
        cancelledAt: null,
        workflow: FinanceInstallmentWorkflow.PLANIFIKUAR,
        ...(scope.installmentId ? { id: scope.installmentId } : {}),
        contract: {
          cancelledAt: null,
          type: FinanceContractType.CLIENT,
          ...(scope.contractId ? { id: scope.contractId } : {}),
          ...(scope.projectId ? { projectId: scope.projectId } : {}),
        },
      },
      include: { contract: { select: { projectId: true } } },
    });
    const ready = candidates.filter((k) =>
      signalMakesReady(
        {
          signal: k.signal.toLowerCase() as 'signing' | 'phase' | 'manual',
          phaseRef: k.phaseRef,
          workflow: 'planifikuar',
        },
        event,
      ),
    );
    for (const k of ready) {
      await tx.financeInstallment.update({
        where: { id: k.id },
        data: {
          workflow: FinanceInstallmentWorkflow.GATI,
          readyAt: new Date(),
          readySource: source,
        },
      });
      await financeAudit(tx, {
        tableName: 'FinanceInstallment',
        rowId: k.id,
        action: 'installment.ready',
        actorId,
        projectId: k.contract.projectId,
        after: { workflow: FinanceInstallmentWorkflow.GATI, source },
      });
    }
    return ready.length;
  }

  // ---------- Helpers ----------

  private installmentData(k: InstallmentPlanDto, no: number, actorId: number) {
    return {
      no,
      label: k.label.trim(),
      shareBp: k.shareBp ?? null,
      amountGrossEur: fromCents(k.amountGrossCents),
      signal: k.signal,
      phaseRef:
        k.signal === FinanceInstallmentSignal.PHASE
          ? k.phaseRef?.trim() || null
          : null,
      expectedOn: dayDate(k.expectedOn),
      createdById: actorId,
    };
  }

  private async installment(id: number) {
    const k = await this.prisma.financeInstallment.findFirst({
      where: { id, cancelledAt: null, contract: { cancelledAt: null } },
      include: { contract: { select: { projectId: true } } },
    });
    if (!k) throw new NotFoundException(INSTALLMENT_NOT_FOUND);
    return k;
  }

  /** "KT-2026-001", the next free number of the year. */
  private async nextNumber(tx: Prisma.TransactionClient) {
    const year = new Date().getFullYear();
    const prefix = `KT-${year}-`;
    const last = await tx.financeContract.findMany({
      where: { number: { startsWith: prefix } },
      select: { number: true },
    });
    const max = last.reduce((m, r) => {
      const n = Number(r.number.slice(prefix.length));
      return Number.isFinite(n) ? Math.max(m, n) : m;
    }, 0);
    return `${prefix}${String(max + 1).padStart(3, '0')}`;
  }

  private uniqueNumber = (e: unknown): never => {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
      throw new ConflictException('Ky numër kontrate ekziston');
    throw e;
  };
}
