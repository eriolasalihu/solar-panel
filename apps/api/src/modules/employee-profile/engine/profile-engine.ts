import { AbsenceKind, ContractKind, EmployeeDocKind } from '@prisma/client';
import type { LeaveAttention } from './leave-engine';

// The profile's engine (spec 4.4 layer 2): pure functions that take rows
// and return what the screens show. No database access in here. Days are
// "yyyy-MM-dd" strings in Kosovo time; the caller passes today.

/** Section 11, the defaults phase 1 needs. Settings rows come in phase 2. */
export const PROFILE_SETTINGS = {
  contractReminderDays: 60,
  probationReminderDays: 14,
  requiredDocuments: [
    EmployeeDocKind.KONTRATE,
    EmployeeDocKind.LETERNJOFTIM,
    EmployeeDocKind.DIPLOME,
    EmployeeDocKind.DEKLARATE_PRIMARE,
  ] as EmployeeDocKind[],
};
export type ProfileSettings = typeof PROFILE_SETTINGS;

const DAY_MS = 86_400_000;
const parse = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** Calendar days from `today` to `day` ("Edhe N ditë"); negative when past. */
export const daysUntil = (today: string, day: string) =>
  Math.round((parse(day) - parse(today)) / DAY_MS);

/** Whole years and months from `from` to `today` (both included as days). */
export function tenure(from: string, today: string) {
  const [fy, fm, fd] = from.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  let months = (ty - fy) * 12 + (tm - fm);
  if (td < fd) months -= 1;
  months = Math.max(0, months);
  return { years: Math.floor(months / 12), months: months % 12 };
}

/** "2 vjet e 9 muaj", "1 vit", "5 muaj", "më pak se një muaj". */
export function tenureText(from: string, today: string) {
  const { years, months } = tenure(from, today);
  const y = years === 1 ? '1 vit' : `${years} vjet`;
  const m = `${months} muaj`;
  if (years && months) return `${y} e ${m}`;
  if (years) return y;
  if (months) return m;
  return 'më pak se një muaj';
}

export interface ContractRow {
  id: number;
  kind: ContractKind;
  startsOn: string;
  endsOn: string | null;
  probationEndsOn: string | null;
  cancelledAt: Date | string | null;
}

const live = <T extends { cancelledAt: Date | string | null }>(rows: T[]) =>
  rows.filter((r) => !r.cancelledAt);

/** The latest non-cancelled contract (not annex): spec 5. */
export function currentContract<T extends ContractRow>(rows: T[]): T | null {
  const contracts = live(rows).filter((r) => r.kind === ContractKind.CONTRACT);
  contracts.sort((a, b) => b.startsOn.localeCompare(a.startsOn) || b.id - a.id);
  return contracts[0] ?? null;
}

/** "Në ACE që nga": the start of the first contract. */
export function firstStart(rows: ContractRow[]): string | null {
  const starts = live(rows)
    .filter((r) => r.kind === ContractKind.CONTRACT)
    .map((r) => r.startsOn)
    .sort();
  return starts[0] ?? null;
}

export interface DocumentRow {
  id: number;
  kind: EmployeeDocKind;
  uploadedAt: Date | string;
  cancelledAt: Date | string | null;
}

export interface ChecklistRow<D> {
  kind: EmployeeDocKind;
  present: boolean;
  /** The newest file of that kind (several annexes: all, newest first). */
  documents: D[];
}

/**
 * Dokumentet (8.6): one row per required paper, plus Anekset when there is
 * one; "N nga M" counts the required rows that have a file.
 */
export function documentChecklist<D extends DocumentRow>(
  docs: D[],
  required: EmployeeDocKind[],
) {
  const byKind = (kind: EmployeeDocKind) =>
    live(docs)
      .filter((d) => d.kind === kind)
      .sort((a, b) => String(b.uploadedAt).localeCompare(String(a.uploadedAt)));
  const rows: ChecklistRow<D>[] = required.map((kind) => {
    const documents = byKind(kind);
    return { kind, present: documents.length > 0, documents };
  });
  const annexes = byKind(EmployeeDocKind.ANEKS);
  if (annexes.length && !required.includes(EmployeeDocKind.ANEKS)) {
    // After the contract, as on the board.
    const at = rows.findIndex((r) => r.kind === EmployeeDocKind.KONTRATE) + 1;
    rows.splice(at, 0, {
      kind: EmployeeDocKind.ANEKS,
      present: true,
      documents: annexes,
    });
  }
  const counted = rows.filter((r) => required.includes(r.kind));
  const done = counted.filter((r) => r.present).length;
  return {
    rows,
    done,
    total: counted.length,
    missing: counted.length - done,
  };
}

export type AttentionKind =
  | 'contract_ends'
  | 'contract_ended'
  | 'probation_ends'
  | 'document_missing'
  | 'cert_expired'
  | 'cert_expires'
  | LeaveAttention['kind'];

export interface AttentionItem {
  kind: AttentionKind;
  /** The date it is about (contract end, probation end), if any. */
  date: string | null;
  /** A leave request's last day. */
  endDate: string | null;
  /** Calendar days until that date (negative: past). */
  days: number | null;
  /** The missing document's kind. */
  documentKind: EmployeeDocKind | null;
  /** The tab its one action word opens. */
  tab: 'punesimi' | 'dokumentet' | 'pushimet' | 'personal';
  /** leave_request: the absence to decide. */
  absenceId: number | null;
  absenceKind: AbsenceKind | null;
  /** carry_unused, sick_many: the number of days. */
  count: number | null;
  /** cert_*: the certificate's name and id. */
  name: string | null;
  certificateId: number | null;
}

const NO_LEAVE = {
  absenceId: null,
  absenceKind: null,
  count: null,
  endDate: null,
  name: null,
  certificateId: null,
};

/**
 * "Kërkon vëmendje" (6.6) in the spec's order: open leave requests, a
 * contract that ends (or ended) within the reminder window, probation that
 * ends within its window (soonest first), missing required papers, last
 * year's unused days after 1 May, many sick days. Certificates that
 * expired or expire soon come right after the open requests (6.6).
 */
export function attention(
  input: {
    contracts: ContractRow[];
    checklist: { rows: { kind: EmployeeDocKind; present: boolean }[] };
    required: EmployeeDocKind[];
    /** From leaveAttention(); absent when the viewer may not see leave. */
    leave?: { first: LeaveAttention[]; last: LeaveAttention[] };
    /** From certificatesDue(); absent when the viewer may not see them. */
    certificates?: {
      id: number;
      name: string;
      expiresOn: string;
      expired: boolean;
      days: number;
    }[];
  },
  today: string,
  settings: ProfileSettings = PROFILE_SETTINGS,
): AttentionItem[] {
  const items: AttentionItem[] = [];
  const contract = currentContract(input.contracts);
  if (contract?.endsOn) {
    const days = daysUntil(today, contract.endsOn);
    if (days <= settings.contractReminderDays) {
      items.push({
        kind: days < 0 ? 'contract_ended' : 'contract_ends',
        date: contract.endsOn,
        days,
        documentKind: null,
        tab: 'punesimi',
        ...NO_LEAVE,
      });
    }
  }
  if (contract?.probationEndsOn) {
    const days = daysUntil(today, contract.probationEndsOn);
    if (days >= 0 && days <= settings.probationReminderDays) {
      items.push({
        kind: 'probation_ends',
        date: contract.probationEndsOn,
        days,
        documentKind: null,
        tab: 'punesimi',
        ...NO_LEAVE,
      });
    }
  }
  items.sort((a, b) => (a.days ?? 0) - (b.days ?? 0));
  for (const row of input.checklist.rows) {
    if (!row.present && input.required.includes(row.kind)) {
      items.push({
        kind: 'document_missing',
        date: null,
        days: null,
        documentKind: row.kind,
        tab: 'dokumentet',
        ...NO_LEAVE,
      });
    }
  }
  const leaveItem = (l: LeaveAttention): AttentionItem => ({
    ...l,
    documentKind: null,
    tab: 'pushimet',
    name: null,
    certificateId: null,
  });
  const certItems = (input.certificates ?? []).map((c): AttentionItem => ({
    ...NO_LEAVE,
    kind: c.expired ? 'cert_expired' : 'cert_expires',
    date: c.expiresOn,
    days: c.days,
    documentKind: null,
    tab: 'personal',
    name: c.name,
    certificateId: c.id,
  }));
  return [
    ...(input.leave?.first ?? []).map(leaveItem),
    ...certItems,
    ...items,
    ...(input.leave?.last ?? []).map(leaveItem),
  ];
}
