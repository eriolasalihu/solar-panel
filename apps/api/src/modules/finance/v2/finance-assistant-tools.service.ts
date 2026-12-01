import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { FinanceContractType } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { invoiceLeft, invoiceStatus } from './engine';
import { FinanceContractsService } from './finance-contracts.service';
import { FinanceProjectsService } from './finance-projects.service';
import { loadSupplierInputs, supplierMoneyRow } from './finance-supplier-money';
import { financeCan, FinanceUser } from './finance-v2.access';
import {
  invoiceWithPayments,
  isoDay,
  toInvoiceMoney,
} from './finance-v2.money';

// Spec section 10, "Assistant": the tools the chat calls to answer money
// questions, each with links into the app. The chat itself is a later
// decision (decision 11); these run today behind the same rights as the
// screens, so the assistant can never show more than the person asking may
// see. Salary amounts are never part of any tool.

export const ASSISTANT_TOOLS = [
  {
    name: 'debt_per_supplier',
    description:
      'Sa i kemi borxh secilit furnitor: borxhi, të kontestuarat, avansi, pagesa e fundit. Opsionale: emri i furnitorit.',
    input: { supplier: 'string?' },
  },
  {
    name: 'open_invoices_per_client',
    description:
      'Faturat e hapura të klientëve: sa ka mbetur për t’u arkëtuar për secilin klient. Opsionale: emri i klientit.',
    input: { client: 'string?' },
  },
  {
    name: 'project_installment',
    description:
      'Në cilin këst është secili projekt: kësti i radhës, statusi dhe shuma. Opsionale: emri ose kodi i projektit.',
    input: { project: 'string?' },
  },
  {
    name: 'financed_by_ace',
    description:
      'Sa ka financuar ACE për secilin projekt (kosto deri sot minus arkëtimet pa TVSH), me koston dhe marzhën e pritur.',
    input: { project: 'string?' },
  },
] as const;

export type AssistantToolName = (typeof ASSISTANT_TOOLS)[number]['name'];

const matches = (text: string | null | undefined, q?: string) =>
  !q || (text ?? '').toLowerCase().includes(q.trim().toLowerCase());

@Injectable()
export class FinanceAssistantToolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contracts: FinanceContractsService,
    private readonly projects: FinanceProjectsService,
  ) {}

  /** The tools this login may call (the chat offers only these). */
  toolsFor(user: FinanceUser) {
    return ASSISTANT_TOOLS.filter((t) => this.allowed(user, t.name));
  }

  private allowed(user: FinanceUser, name: AssistantToolName) {
    if (name === 'financed_by_ace' || name === 'project_installment')
      return financeCan(user, 'viewProjectMoney');
    return financeCan(user, 'view');
  }

  async run(name: string, input: Record<string, unknown>, user: FinanceUser) {
    const tool = ASSISTANT_TOOLS.find((t) => t.name === name);
    if (!tool) throw new BadRequestException('Mjeti nuk njihet');
    if (!this.allowed(user, tool.name))
      throw new ForbiddenException('Ky mjet nuk është për ju.');
    const q = (k: string) =>
      typeof input[k] === 'string' ? (input[k] as string) : undefined;
    switch (tool.name) {
      case 'debt_per_supplier':
        return this.debtPerSupplier(q('supplier'));
      case 'open_invoices_per_client':
        return this.openInvoices(q('client'));
      case 'project_installment':
        return this.projectInstallment(user, q('project'));
      case 'financed_by_ace':
        return this.financedByAce(user, q('project'));
    }
  }

  private async debtPerSupplier(query?: string) {
    const [inputs, suppliers] = await Promise.all([
      loadSupplierInputs(this.prisma),
      this.prisma.supplier.findMany({ select: { id: true, name: true } }),
    ]);
    return suppliers
      .filter((s) => matches(s.name, query))
      .map((s) => {
        const m = supplierMoneyRow(s.id, inputs.get(s.id));
        return {
          supplier: s.name,
          debtCents: Math.max(0, m.balanceCents),
          advanceCents: Math.max(0, -m.balanceCents),
          contestedCents: m.contestedCents,
          lastPaymentOn: m.lastPaymentOn,
          link: `/finance/furnitoret/${s.id}`,
        };
      })
      .filter((r) => r.debtCents || r.advanceCents || r.contestedCents)
      .sort((a, b) => b.debtCents - a.debtCents);
  }

  private async openInvoices(query?: string) {
    const invoices = await this.prisma.invoice.findMany({
      where: { cancelledAt: null },
      include: {
        ...invoiceWithPayments,
        partner: { select: { id: true, name: true } },
        project: { select: { id: true, title: true } },
      },
      orderBy: { issuedAt: 'asc' },
    });
    const byClient = new Map<
      number,
      {
        client: string;
        leftCents: number;
        invoices: {
          prodataNo: string | null;
          issuedOn: string | null;
          project: string | null;
          leftCents: number;
          status: string;
        }[];
      }
    >();
    for (const i of invoices) {
      if (!i.partner || !matches(i.partner.name, query)) continue;
      const m = toInvoiceMoney(i);
      const left = invoiceLeft(m);
      if (left <= 0) continue;
      const g = byClient.get(i.partner.id) ?? {
        client: i.partner.name,
        leftCents: 0,
        invoices: [],
      };
      g.leftCents += left;
      g.invoices.push({
        prodataNo: i.prodataNo,
        issuedOn: isoDay(i.issuedAt),
        project: i.project?.title ?? null,
        leftCents: left,
        status: invoiceStatus(m),
      });
      byClient.set(i.partner.id, g);
    }
    return [...byClient.values()]
      .map((g) => ({ ...g, link: '/finance?tab=klientet' }))
      .sort((a, b) => b.leftCents - a.leftCents);
  }

  /** Projects this login may see: all for Financa, own ones for engineers. */
  private async visibleProjectIds(user: FinanceUser, ids: number[]) {
    if (financeCan(user, 'view')) return new Set(ids);
    const own = await this.projects.engineerProjectIds(user.id);
    return new Set(ids.filter((id) => own.has(id)));
  }

  private async projectInstallment(user: FinanceUser, query?: string) {
    const contracts = (
      await this.contracts.list(FinanceContractType.CLIENT)
    ).filter(
      (c) =>
        c.project &&
        (matches(c.project.title, query) || matches(c.project.code, query)),
    );
    const visible = await this.visibleProjectIds(
      user,
      contracts.map((c) => c.project!.id),
    );
    return contracts
      .filter((c) => visible.has(c.project!.id))
      .map((c) => {
        const next =
          c.installments.find(
            (k) => !['paguar', 'e_anuluar'].includes(String(k.status)),
          ) ?? null;
        return {
          project: c.project!.title,
          contract: c.number,
          installment: next
            ? {
                no: next.no,
                label: next.label,
                status: next.status,
                amountCents: next.amountGrossCents,
                expectedOn: next.expectedOn,
              }
            : null,
          allPaid: next == null,
          link: `/finance/kontratat/${c.id}`,
        };
      });
  }

  private async financedByAce(user: FinanceUser, query?: string) {
    const rows = await this.projects.margins();
    const visible = await this.visibleProjectIds(
      user,
      rows.map((r) => r.project.id),
    );
    return rows
      .filter(
        (r) =>
          visible.has(r.project.id) &&
          (matches(r.project.title, query) || matches(r.project.code, query)),
      )
      .map((r) => ({
        project: r.project.title,
        financedByAceCents: r.financedByAceCents,
        covered: r.financedByAceCents <= 0,
        costSoFarCents: r.costSoFarCents,
        expectedMarginCents: r.expectedMarginCents,
        overBudget: r.overBudget,
        link: `/projects/${r.project.id}?tab=money`,
      }));
  }
}
