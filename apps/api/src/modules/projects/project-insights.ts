import {
  DealOutcome,
  DependencyType,
  ProjectEventKind,
  ProjectEventStatus,
  ProjectStage,
} from '@prisma/client';
import { STAGE_BY_KEY } from '../../common/phases';

// Everything here is worked out from data already loaded (no queries), so
// lists of projects stay a fixed number of queries however long they are.

export const ProjectStatus = {
  DONE: 'DONE', // Përfunduar
  LATE: 'LATE', // Me vonesë
  WAITING: 'WAITING', // Në pritje
  NEW: 'NEW', // E re
  ON_TIME: 'ON_TIME', // Në kohë
} as const;
export type ProjectStatus = (typeof ProjectStatus)[keyof typeof ProjectStatus];

const DAY_MS = 24 * 60 * 60 * 1000;
const NEW_FOR_MS = 3 * DAY_MS;

/** Whole days from `from` to `to`, both "yyyy-MM-dd". */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

export interface StatusInput {
  stage: ProjectStage;
  outcome: DealOutcome;
  stageDueAt: string | null; // yyyy-MM-dd
  createdAt: Date;
  openDependencies: number;
  pendingStockRequests: number;
}

/** Checked in this order: DONE, LATE, WAITING, NEW, ON_TIME. */
export function projectStatus(
  p: StatusInput,
  today: string,
  now: Date,
): { status: ProjectStatus; daysLate: number } {
  if (p.stage === ProjectStage.WARRANTY || p.outcome !== DealOutcome.OPEN)
    return { status: ProjectStatus.DONE, daysLate: 0 };
  if (p.stageDueAt && p.stageDueAt < today)
    return {
      status: ProjectStatus.LATE,
      daysLate: daysBetween(p.stageDueAt, today),
    };
  if (p.openDependencies > 0 || p.pendingStockRequests > 0)
    return { status: ProjectStatus.WAITING, daysLate: 0 };
  if (
    p.stage === ProjectStage.REQUEST &&
    now.getTime() - p.createdAt.getTime() < NEW_FOR_MS
  )
    return { status: ProjectStatus.NEW, daysLate: 0 };
  return { status: ProjectStatus.ON_TIME, daysLate: 0 };
}

/** Late first (most days first), then by deadline (none last), finished last. */
export function compareProjects(
  a: {
    status: ProjectStatus;
    daysLate: number;
    stageDueAt: string | null;
    updatedAt: Date;
    id: number;
  },
  b: {
    status: ProjectStatus;
    daysLate: number;
    stageDueAt: string | null;
    updatedAt: Date;
    id: number;
  },
) {
  const rank = (p: typeof a) =>
    p.status === ProjectStatus.DONE
      ? 2
      : p.status === ProjectStatus.LATE
        ? 0
        : 1;
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (a.status === ProjectStatus.LATE && a.daysLate !== b.daysLate)
    return b.daysLate - a.daysLate;
  if (a.status !== ProjectStatus.DONE && a.stageDueAt !== b.stageDueAt) {
    if (!a.stageDueAt) return 1;
    if (!b.stageDueAt) return -1;
    return a.stageDueAt < b.stageDueAt ? -1 : 1;
  }
  return b.updatedAt.getTime() - a.updatedAt.getTime() || b.id - a.id;
}

// ---------- "Çka pres nga të tjerët" ----------

export interface WaitItem {
  key: string;
  /** The Pritje's or the stock request's id (see source). */
  id: number;
  who: string;
  what: string;
  project: { id: number; title: string };
  since: Date;
  days: number;
  source: 'DEPENDENCY' | 'STOCK_REQUEST';
  /** Internal: only outside parties count for the "not answering" alert. */
  external: boolean;
}

export const publicWait = (w: WaitItem) => ({
  key: w.key,
  id: w.id,
  who: w.who,
  what: w.what,
  project: w.project,
  since: w.since,
  days: w.days,
  source: w.source,
});

// ---------- Alerts ----------

export type AlertLevel = 'DANGER' | 'WARNING' | 'INFO';

export interface ProjectAlert {
  key: string;
  level: AlertLevel;
  projectId: number;
  /** The whole sentence (the project's own page). */
  text: string;
  /** For the "Sot" tiles: the project's name over a short reason. */
  projectTitle: string;
  short: string;
}

const LEVEL_RANK: Record<AlertLevel, number> = {
  DANGER: 0,
  WARNING: 1,
  INFO: 2,
};

/** DANGER first; otherwise the order they came in (the projects' order). */
export const sortAlerts = (alerts: ProjectAlert[]) =>
  alerts
    .map((a, i) => ({ a, i }))
    .sort((x, y) => LEVEL_RANK[x.a.level] - LEVEL_RANK[y.a.level] || x.i - y.i)
    .map((x) => x.a);

export interface AlertInput {
  id: number;
  title: string;
  stage: ProjectStage;
  status: ProjectStatus;
  daysLate: number;
  stageDueAt: string | null;
  checklist: { done: number; total: number };
  /** Product names this project needs but the stock can't give. */
  missingProducts: string[];
  waits: WaitItem[];
  openIssues: number;
  recentPhotos: number; // PHOTO files uploaded in the last 30 days
}

const LONG_WAIT_DAYS = 14;
const DUE_WORDS = ['sot', 'nesër', 'pasnesër'];

/** Rule-based warnings for one project (none for finished projects). */
export function projectAlerts(p: AlertInput, today: string): ProjectAlert[] {
  if (p.status === ProjectStatus.DONE) return [];
  const label = STAGE_BY_KEY[p.stage].label;
  const alerts: ProjectAlert[] = [];
  const add = (key: string, level: AlertLevel, text: string, short: string) =>
    alerts.push({
      key: `${key}-${p.id}`,
      level,
      projectId: p.id,
      text,
      projectTitle: p.title,
      short,
    });

  if (p.status === ProjectStatus.LATE) {
    add(
      'late',
      'DANGER',
      `${p.title} është ${p.daysLate} ditë pas afatit të fazës "${label}".`,
      `${p.daysLate} ditë pas afatit · ${label}`,
    );
  }
  for (const product of p.missingProducts) {
    add(
      `stock-${product}`,
      'DANGER',
      `${product} mungon në stok — pa të nuk mund të vazhdojë ${label.toLowerCase()}.`,
      `Mungon në stok: ${product}`,
    );
  }
  for (const w of p.waits) {
    if (!w.external || w.days < LONG_WAIT_DAYS) continue;
    alerts.push({
      key: `wait-${w.key}`,
      level: 'WARNING',
      projectId: p.id,
      text: `${w.who} nuk është përgjigjur prej ${w.days} ditësh për ${w.what}.`,
      projectTitle: p.title,
      short: `${w.who} pa përgjigje prej ${w.days} ditësh`,
    });
  }
  if (p.stageDueAt && p.status !== ProjectStatus.LATE) {
    const daysLeft = daysBetween(today, p.stageDueAt);
    const { done, total } = p.checklist;
    if (daysLeft >= 0 && daysLeft <= 2 && done < total) {
      add(
        'due',
        'WARNING',
        `Afati i fazës "${label}" është ${DUE_WORDS[daysLeft]}, por lista është ${done}/${total}.`,
        `Afati ${DUE_WORDS[daysLeft]} · lista ${done}/${total}`,
      );
    }
  }
  if (
    (p.stage === ProjectStage.INSTALLATION ||
      p.stage === ProjectStage.HANDOVER) &&
    p.openIssues > 0
  ) {
    add(
      'issues',
      'WARNING',
      p.openIssues === 1
        ? 'Ka 1 problem të hapur para dorëzimit.'
        : `Ka ${p.openIssues} probleme të hapura para dorëzimit.`,
      p.openIssues === 1
        ? '1 problem i hapur para dorëzimit'
        : `${p.openIssues} probleme të hapura para dorëzimit`,
    );
  }
  if (p.stage === ProjectStage.HANDOVER && p.recentPhotos === 0) {
    add(
      'photos',
      'INFO',
      'Mungojnë fotot e dorëzimit.',
      'Mungojnë fotot e dorëzimit',
    );
  }
  return alerts;
}

// ---------- Today / week ----------

export type Tone = 'blue' | 'amber' | 'green' | 'red' | 'gray';

export const eventTone = (
  kind: ProjectEventKind,
  status: ProjectEventStatus,
): Tone =>
  status === ProjectEventStatus.PROBLEM
    ? 'red'
    : status === ProjectEventStatus.DONE
      ? 'green'
      : kind === ProjectEventKind.INSTALL
        ? 'amber'
        : 'blue';

export const WEEKDAY_LABELS = [
  'E hënë',
  'E martë',
  'E mërkurë',
  'E enjte',
  'E premte',
];

/** Sorts by "HH:mm", items without a time last (stable otherwise). */
export const byTime = <T extends { time: string | null }>(items: T[]) =>
  items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => {
      if (a.item.time === b.item.time) return a.i - b.i;
      if (a.item.time === null) return 1;
      if (b.item.time === null) return -1;
      return a.item.time < b.item.time ? -1 : 1;
    })
    .map((x) => x.item);

export const isExternal = (type: DependencyType) =>
  type === DependencyType.EXTERNAL;
