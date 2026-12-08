import type {
  Viewer,
  AbsenceKind,
  LejeReason,
  AbsenceState,
  ProfileDocument,
} from './profileTypes';

// Pushimet dhe mungesat (phase 2).

export interface LeaveBalance {
  year: number;
  annual: {
    defaultDays: number;
    seniority: number;
    firstYear: boolean;
    entitlement: number;
    extra: number;
    carry: {
      carriedIn: number;
      deadline: string;
      carryUsed: number;
      dropped: number;
      past: boolean;
    };
    total: number;
    used: number;
    left: number;
    pending: number;
  };
  sick: { used: number; of: number };
  leje: number;
  unpaid: number;
  taken: number;
}

export interface WorkItem {
  type: 'task' | 'phase';
  id: number;
  title: string;
  on: string;
  context: string | null;
}

export interface LeaveChecks {
  days: string[];
  workingDays: number;
  balance: null | {
    ok: boolean;
    left: number;
    leftAfter: number;
    short: number;
  };
  notice: null | { ok: boolean; daysAhead: number; required: number };
  work: { ok: boolean; items: WorkItem[] };
  leje: null | { ok: boolean; max: number };
}

export interface Absence {
  id: number;
  kind: AbsenceKind;
  lejeReason: LejeReason | null;
  fromOn: string;
  toOn: string;
  excludedDates: string[];
  /** The working days taken (the chips still ticked). */
  days: string[];
  workingDays: number;
  state: AbsenceState;
  requestedBy: string | null;
  requestedAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  coveredBy: { id: number; fullName: string } | null;
  note: string | null;
  document: ProfileDocument | null;
  hasPaper: boolean;
  cancelled: { at: string; by: string | null; note: string | null } | null;
}

export interface LeavePayload {
  today: string;
  year: number;
  viewer: Viewer;
  can: { decide: boolean; ask: boolean; cancelOwn: boolean };
  balance: LeaveBalance;
  entitlement: {
    annualDays: number | null;
    extraDays: number;
    extraReason: string | null;
    carriedOverDays: number | null;
  };
  awayUntil: { until: string; kind: AbsenceKind } | null;
  absences: Absence[];
  requests: (Absence & { checks: LeaveChecks })[];
  holidays: { id: number; onDate: string; name: string; confirmed: boolean }[];
  settings: {
    noticeDays: number;
    sickPaidDays: number;
    sickPaperAfterDays: number;
    lejeDays: Record<LejeReason, number>;
  };
}

export interface AbsenceInput {
  kind: AbsenceKind;
  lejeReason?: LejeReason | null;
  fromOn: string;
  toOn: string;
  excludedDates?: string[];
  coveredById?: number | null;
  note?: string;
}

export interface LeavePreview {
  candidates: string[];
  holidays: string[];
  annualLeft: number;
  checks: LeaveChecks;
  overlaps: {
    id: number;
    kind: AbsenceKind;
    state: AbsenceState;
    fromOn: string;
    toOn: string;
  }[];
}

export interface HolidayList {
  year: number;
  confirmed: boolean;
  rows: { id: number; onDate: string; name: string; confirmed: boolean }[];
}

export interface EntitlementInput {
  year: number;
  annualDays?: number | null;
  extraDays?: number;
  extraReason?: string;
  carriedOverDays?: number | null;
}

/** Who is away on some days: dates only, never the kind. */
export interface AwayPerson {
  employee: { id: number; fullName: string };
  periods: { fromOn: string; toOn: string }[];
  days: string[];
  untilFrom: string | null;
}

/** Pasqyra "Kërkon vendimin tënd" (owners). */
export interface ProfileDecisions {
  requests: {
    absenceId: number;
    employee: { id: number; fullName: string };
    kind: AbsenceKind;
    fromOn: string;
    toOn: string;
    workingDays: number;
    requestedAt: string;
    link: string;
  }[];
  contracts: {
    contractId: number;
    employee: { id: number; fullName: string };
    kind: 'contract_ends' | 'contract_ended' | 'probation_ends';
    date: string;
    days: number;
    link: string;
  }[];
}
