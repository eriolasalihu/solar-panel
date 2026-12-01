// Linking the lines of a bank import (spec 7.2). Produces a proposal only;
// nothing is written until a person confirms it.

import { Cents } from '../engine/money';
import { IsoDate } from '../engine/dates';
import { BankLineIn } from './bank-excel';
import { normalizeText } from './cells';

export type PartnerKind = 'client' | 'supplier';

export interface LinkPartner {
  id: number;
  kind: PartnerKind;
  /** The name exactly as Pro-Data writes it in "Subjekti". */
  prodataName: string | null;
}

export interface LinkLoan {
  id: number;
  /** Subjects or account names that mean this loan (e.g. "RBKO Kredia"). */
  names: readonly string[];
  /** Pro-Data account codes of the loan. */
  accountCodes: readonly string[];
}

/** A link Erza made by hand, remembered as account code + subject. */
export interface LearnedLink {
  accountCode: string;
  subject: string;
  target:
    | { kind: 'partner'; partnerKind: PartnerKind; partnerId: number }
    | { kind: 'loan'; loanId: number }
    | { kind: 'plain' };
}

export interface OpenInvoice {
  id: number;
  partnerId: number;
  prodataNo: string | null;
  issuedOn: IsoDate;
  leftCents: Cents;
}

export interface LinkContext {
  /** `prodata_id`s already imported for this bank account. */
  existingIds: ReadonlySet<string>;
  partners: readonly LinkPartner[];
  loans: readonly LinkLoan[];
  learned: readonly LearnedLink[];
  /** Account codes (or prefixes) that are plain lines: ATK, customs,
   *  salaries, bank fees, expenses. From settings. */
  plainAccountPrefixes: readonly string[];
  openInvoices: readonly OpenInvoice[];
}

export type LineLink =
  | {
      kind: 'receipt';
      partnerId: number;
      allocations: { invoiceId: number; cents: Cents }[];
      /** Money with no open invoice left: "arkëtim pa faturë". */
      unallocatedCents: Cents;
      how: 'number_in_text' | 'exact_amount' | 'oldest' | 'none_open';
    }
  | { kind: 'supplier_payment'; partnerId: number }
  | { kind: 'loan'; loanId: number }
  | { kind: 'plain' }
  | {
      kind: 'unlinked';
      reason: 'unknown_subject' | 'wrong_direction' | 'no_subject';
    };

export interface LinkedLine {
  line: BankLineIn;
  link: LineLink;
  /** auto = placed by the app; unlinked = shown to Erza with "Lidh". */
  state: 'auto' | 'unlinked';
  /** How it was placed, for the proposal screen. */
  via: 'loan' | 'subject' | 'learned' | 'account' | null;
}

export interface LinkProposal {
  total: number;
  skipped: BankLineIn[];
  lines: LinkedLine[];
  linked: number;
  unlinked: number;
  /** Subjects with no partner in the register: proposed as new partners. */
  newPartners: { name: string; direction: 'in' | 'out' }[];
}

const compact = (s: string) => normalizeText(s).replace(/[\s/]/g, '');

const learnedKey = (accountCode: string, subject: string) =>
  `${normalizeText(accountCode)}|${normalizeText(subject)}`;

/**
 * Spreads a receipt over a client's open invoices: an invoice whose number
 * is in the description or reference first; else the oldest with exactly
 * that amount left; else the oldest. What is larger than one invoice flows
 * to the next oldest. `left` is updated so later lines see what is left.
 */
const allocate = (
  line: BankLineIn,
  invoices: OpenInvoice[],
  left: Map<number, Cents>,
): Omit<Extract<LineLink, { kind: 'receipt' }>, 'kind' | 'partnerId'> => {
  const open = invoices
    .filter((i) => (left.get(i.id) ?? 0) > 0)
    .sort((a, b) => a.issuedOn.localeCompare(b.issuedOn) || a.id - b.id);
  if (open.length === 0)
    return {
      allocations: [],
      unallocatedCents: line.inCents,
      how: 'none_open',
    };

  const text = compact(`${line.description} ${line.reference}`);
  const byNumber = open.find(
    (i) => i.prodataNo && text.includes(compact(i.prodataNo)),
  );
  const exact = open.find((i) => left.get(i.id) === line.inCents);
  const first = byNumber ?? exact ?? open[0];
  const how = byNumber ? 'number_in_text' : exact ? 'exact_amount' : 'oldest';

  const order = [first, ...open.filter((i) => i !== first)];
  let rest = line.inCents;
  const allocations: { invoiceId: number; cents: Cents }[] = [];
  for (const inv of order) {
    if (rest <= 0) break;
    const take = Math.min(rest, left.get(inv.id) ?? 0);
    if (take <= 0) continue;
    allocations.push({ invoiceId: inv.id, cents: take });
    left.set(inv.id, (left.get(inv.id) ?? 0) - take);
    rest -= take;
  }
  return { allocations, unallocatedCents: rest, how };
};

export const linkBankLines = (
  lines: readonly BankLineIn[],
  ctx: LinkContext,
): LinkProposal => {
  const skipped = lines.filter((l) => ctx.existingIds.has(l.prodataId));
  const fresh = lines
    .filter((l) => !ctx.existingIds.has(l.prodataId))
    .sort((a, b) => a.valueOn.localeCompare(b.valueOn) || a.rowNo - b.rowNo);

  const byName = new Map<string, LinkPartner[]>();
  for (const p of ctx.partners) {
    if (!p.prodataName) continue;
    const key = normalizeText(p.prodataName);
    byName.set(key, [...(byName.get(key) ?? []), p]);
  }
  const learned = new Map(
    ctx.learned.map((l) => [learnedKey(l.accountCode, l.subject), l]),
  );
  const left = new Map(ctx.openInvoices.map((i) => [i.id, i.leftCents]));
  const invoicesOf = (partnerId: number) =>
    ctx.openInvoices.filter((i) => i.partnerId === partnerId);
  const isLoan = (l: BankLineIn) =>
    ctx.loans.find(
      (loan) =>
        loan.accountCodes.includes(l.accountCode) ||
        loan.names.some(
          (n) =>
            normalizeText(n) !== '' &&
            (normalizeText(n) === normalizeText(l.subject) ||
              normalizeText(n) === normalizeText(l.accountName)),
        ),
    );
  const isPlainAccount = (code: string) =>
    code !== '' && ctx.plainAccountPrefixes.some((p) => code.startsWith(p));

  const partnerLink = (l: BankLineIn, p: LinkPartner): LineLink => {
    const moneyIn = l.inCents > 0;
    if (p.kind === 'client' && moneyIn)
      return {
        kind: 'receipt',
        partnerId: p.id,
        ...allocate(l, invoicesOf(p.id), left),
      };
    if (p.kind === 'supplier' && !moneyIn)
      return { kind: 'supplier_payment', partnerId: p.id };
    return { kind: 'unlinked', reason: 'wrong_direction' };
  };

  const newPartners = new Map<
    string,
    { name: string; direction: 'in' | 'out' }
  >();
  const out: LinkedLine[] = fresh.map((line) => {
    const loan = isLoan(line);
    if (loan)
      return {
        line,
        link: { kind: 'loan', loanId: loan.id },
        state: 'auto',
        via: 'loan',
      };

    const direction = line.inCents > 0 ? 'in' : 'out';
    const matches = byName.get(normalizeText(line.subject)) ?? [];
    const partner =
      matches.find((p) => (p.kind === 'client') === (direction === 'in')) ??
      matches[0];
    if (partner) {
      const link = partnerLink(line, partner);
      return {
        line,
        link,
        state: link.kind === 'unlinked' ? 'unlinked' : 'auto',
        via: 'subject',
      };
    }

    const known = learned.get(learnedKey(line.accountCode, line.subject));
    if (known) {
      const t = known.target;
      const link: LineLink =
        t.kind === 'plain'
          ? { kind: 'plain' }
          : t.kind === 'loan'
            ? { kind: 'loan', loanId: t.loanId }
            : partnerLink(line, {
                id: t.partnerId,
                kind: t.partnerKind,
                prodataName: null,
              });
      return {
        line,
        link,
        state: link.kind === 'unlinked' ? 'unlinked' : 'auto',
        via: 'learned',
      };
    }

    if (isPlainAccount(line.accountCode))
      return { line, link: { kind: 'plain' }, state: 'auto', via: 'account' };

    if (line.subject) {
      const key = normalizeText(line.subject);
      if (!newPartners.has(key))
        newPartners.set(key, { name: line.subject, direction });
      return {
        line,
        link: { kind: 'unlinked', reason: 'unknown_subject' },
        state: 'unlinked',
        via: null,
      };
    }
    return {
      line,
      link: { kind: 'unlinked', reason: 'no_subject' },
      state: 'unlinked',
      via: null,
    };
  });

  const unlinked = out.filter((l) => l.state === 'unlinked').length;
  return {
    total: lines.length,
    skipped,
    lines: out,
    linked: out.length - unlinked,
    unlinked,
    newPartners: [...newPartners.values()],
  };
};

/** What to remember when Erza links a line by hand. */
export const learnFrom = (
  line: Pick<BankLineIn, 'accountCode' | 'subject'>,
  target: LearnedLink['target'],
): LearnedLink => ({
  accountCode: line.accountCode,
  subject: line.subject,
  target,
});
