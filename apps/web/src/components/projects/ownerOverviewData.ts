import {
  ChecklistState,
  GridConnection,
  InvoiceStatus,
  IssueStatus,
  ProjectEventStatus,
  type IChecklistItem,
  type IInvoice,
  type IProjectAlert,
  type IProjectEvent,
  type IProjectFile,
  type IProjectHistoryEntry,
  type IProjectIssue,
  type IWaitItem,
} from '@/interfaces';
import type {
  FazaView,
  FazatPlan,
} from '@/features/terreni/shared/terreni-fazat';
import type {
  ProjectTransport,
  TripView,
} from '@/features/transporti/api/transporti';
import { formatAl } from './ownerCardData';

// The owner's overview (Përmbledhja), adapted from the records the app
// already loads. No sample data: what a source does not give is left out
// or said plainly. Tested in ownerOverviewData.test.ts.

// ---------- Dates ----------

/** 'yyyy-MM-dd' of a local day. */
export const localDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;

const addLocalDays = (d: Date, days: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

/**
 * «7 ditët e ardhshme»: this project's planned events from local today
 * (included) to today + 7 days (left out), by date and then time.
 */
export function nextSevenDays(
  events: IProjectEvent[],
  now: Date,
): IProjectEvent[] {
  const from = localDay(now);
  const to = localDay(addLocalDays(now, 7));
  return events
    .filter(
      (e) =>
        e.status === ProjectEventStatus.PLANNED &&
        e.date >= from &&
        e.date < to,
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.time ?? '99:99').localeCompare(b.time ?? '99:99'),
    );
}

/** "Sot", "Nesër", else null (the page writes the weekday and date). */
export function nearDayWord(date: string, now: Date): string | null {
  if (date === localDay(now)) return 'Sot';
  if (date === localDay(addLocalDays(now, 1))) return 'Nesër';
  return null;
}

// ---------- Lëvizjet e fundit ----------

export const recentHistory = (entries: IProjectHistoryEntry[], count = 5) =>
  [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, count);

// ---------- Dokumentet ----------

/** Stored project files: not a report's attachments. */
export const storedFiles = (files: IProjectFile[]) =>
  files.filter((f) => f.reportId === null);

/** "Oferta 2, Kontrata 1…", biggest first; files without one last. */
export function fileGroups(files: IProjectFile[]) {
  const counts = new Map<string, number>();
  for (const f of files) {
    const key = f.category?.trim() || 'Të tjera';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort(
      (a, b) =>
        Number(a.label === 'Të tjera') - Number(b.label === 'Të tjera') ||
        b.count - a.count,
    );
}

// ---------- Problemet ----------

export function issueSummary(issues: IProjectIssue[]) {
  const open = issues
    .filter((i) => i.status === IssueStatus.OPEN)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    openCount: open.length,
    top: open.slice(0, 2),
    resolvedCount: issues.filter((i) => i.status === IssueStatus.RESOLVED)
      .length,
  };
}

// ---------- Transporti ----------

const OPEN_TRIP = new Set<TripView['status']>(['PLANIFIKUAR', 'NE_RRUGE']);
const RECEIVED_TRIP = new Set<TripView['status']>(['DOREZUAR', 'MBYLLUR']);

/** Open trips first by planned day, then received ones newest first. */
export function orderTrips(trips: TripView[]): TripView[] {
  const key = (t: TripView) => `${t.day} ${t.windowFrom}`;
  const open = trips
    .filter((t) => OPEN_TRIP.has(t.status))
    .sort((a, b) => key(a).localeCompare(key(b)));
  const received = trips
    .filter((t) => RECEIVED_TRIP.has(t.status))
    .sort((a, b) => key(b).localeCompare(key(a)));
  return [...open, ...received];
}

export function transportSummary(tab: ProjectTransport) {
  const ordered = orderTrips(tab.trips);
  const open = ordered.filter((t) => OPEN_TRIP.has(t.status));
  const cost = tab.numbers.cost;
  return {
    doneCount: ordered.length - open.length,
    openCount: open.length + tab.numbers.openRequests,
    next: open[0] ?? null,
    trips: ordered,
    // Only when the server sent it (it does for those who may see cost).
    budget:
      cost && cost.budgetCents !== null
        ? { spentCents: cost.spentCents, budgetCents: cost.budgetCents }
        : null,
  };
}

export const tripOpen = (t: TripView) => OPEN_TRIP.has(t.status);

export const euroFromCents = (cents: number) =>
  `${formatAl(Math.round(cents / 100))} €`;

// ---------- Materiali ----------

export function materialSummary(tab: ProjectTransport) {
  const rows = tab.material
    .filter((m) => m.needed !== null || m.onSite > 0)
    .map((m) => ({
      key: m.product.id,
      name: m.product.name,
      unit: m.product.unit,
      onSite: m.onSite,
      needed: m.needed,
      damaged: m.damaged,
      toSend: m.toSend,
    }));
  const panels = tab.numbers.panels;
  const toSend = rows.reduce((sum, r) => sum + (r.toSend ?? 0), 0);
  const damaged = rows.reduce((sum, r) => sum + r.damaged, 0);
  return {
    panels,
    // On site against what is needed (damaged pieces are not counted twice).
    percent:
      panels && panels.needed > 0
        ? Math.min(100, (panels.onSite / panels.needed) * 100)
        : null,
    rows,
    toSend,
    damaged,
  };
}

// ---------- Paratë ----------

export function moneySummary(
  invoices: IInvoice[],
  totals: {
    paidEur: number;
    balanceEur: number;
    overdueEur: number;
    uninvoicedEur: number | null;
  },
  valueEur: number | null,
) {
  const live = invoices
    .filter((i) => i.status !== InvoiceStatus.CANCELLED)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const paid = live.filter((i) => i.status === InvoiceStatus.PAID);
  return {
    count: live.length,
    paidCount: paid.length,
    next: live.find((i) => i.status !== InvoiceStatus.PAID) ?? null,
    collectedEur: totals.paidEur,
    openEur: totals.balanceEur,
    overdueEur: totals.overdueEur,
    futureEur: totals.uninvoicedEur,
    // Cash collected against the contract amount, when it is known.
    collectedPercent:
      valueEur !== null && valueEur > 0
        ? Math.round((totals.paidEur / valueEur) * 100)
        : null,
  };
}

// ---------- Ekipi i projektit ----------

export interface TeamMember {
  id: number;
  name: string;
  initials: string;
  role: string;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /\p{L}/u.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || '?';

const listNrs = (nrs: string[]) =>
  nrs.length === 1
    ? `Faza ${nrs[0]}`
    : `Fazat ${nrs.slice(0, -1).join(', ')} dhe ${nrs[nrs.length - 1]}`;

type PersonLike = { id: number; fullName: string } | null | undefined;

/**
 * One row per person: the project's lead and manager (merged when they
 * are the same person), then who holds or helps on each phase.
 */
export function mergeTeam(input: {
  manager: PersonLike;
  lead: PersonLike;
  phases: Pick<FazaView, 'nr' | 'responsible' | 'helper'>[];
  /** Without a plan: the person of the phase in work. */
  current?: { person: PersonLike; nr: string } | null;
}): TeamMember[] {
  const people = new Map<
    number,
    {
      name: string;
      lead: boolean;
      manager: boolean;
      holds: string[];
      helps: string[];
    }
  >();
  const touch = (p: { id: number; fullName: string }) => {
    let row = people.get(p.id);
    if (!row) {
      row = {
        name: p.fullName,
        lead: false,
        manager: false,
        holds: [],
        helps: [],
      };
      people.set(p.id, row);
    }
    return row;
  };
  if (input.lead) touch(input.lead).lead = true;
  if (input.manager) touch(input.manager).manager = true;
  for (const ph of input.phases) {
    if (ph.responsible) touch(ph.responsible).holds.push(ph.nr);
    if (ph.helper && ph.helper.id !== ph.responsible?.id) {
      touch(ph.helper).helps.push(ph.nr);
    }
  }
  if (input.current?.person) {
    const row = touch(input.current.person);
    if (!row.holds.includes(input.current.nr)) {
      row.holds.push(input.current.nr);
    }
  }
  return [...people.entries()].map(([id, r]) => {
    const parts: string[] = [];
    if (r.lead) parts.push('Drejton projektin');
    if (r.manager) parts.push(r.lead ? 'menaxher' : 'Menaxher i projektit');
    if (r.holds.length) parts.push(listNrs(r.holds));
    if (r.helps.length) {
      parts.push(`ndihmon në ${listNrs(r.helps).toLowerCase()}`);
    }
    return {
      id,
      name: r.name,
      initials: initials(r.name),
      role: parts.join(' · ') || 'Në ekip',
    };
  });
}

// ---------- Karta teknike ----------

// "1.152" → 1152; "0,55" → 0.55.
const parseAl = (raw: string) => {
  const s = raw.replace(/\s/g, '');
  const n = Number(
    /,\d+$/.test(s)
      ? s.replace(/\./g, '').replace(',', '.')
      : s.replace(/[.,](?=\d{3}\b)/g, ''),
  );
  return Number.isFinite(n) ? n : null;
};

/** "1.152 × 580 W" → { count: 1152, watts: 580 }. */
export function parsePanels(text: string | null) {
  const m = text?.match(/([\d.,\s]+?)\s*[×xX*]\s*([\d.,]+)\s*W\b/);
  if (!m) return null;
  const count = parseAl(m[1] ?? '');
  const watts = parseAl(m[2] ?? '');
  return count && watts ? { count, watts } : null;
}

/** "6 × 100 kW" → 600; "100 kW" → 100; a model name → null. */
export function parseAcKw(text: string | null) {
  if (!text) return null;
  const many = text.match(/(\d+)\s*[×xX*]\s*([\d.,]+)\s*kW\b/i);
  if (many) {
    const n = parseAl(many[1] ?? '');
    const kw = parseAl(many[2] ?? '');
    return n && kw ? n * kw : null;
  }
  const one = text.match(/([\d.,]+)\s*kW\b/i);
  return one ? parseAl(one[1] ?? '') : null;
}

export interface TechRow {
  label: string;
  value: string;
}

export function technicalRows(p: {
  clientName: string;
  code: string;
  capacityKw: number | null;
  panels: string | null;
  inverter: string | null;
  roofDescription: string | null;
  connection: GridConnection;
  batteryKwh: number | null;
  monthlyConsumptionKwh: number | null;
  connectionLabel: string;
}): { rows: TechRow[]; fallback: boolean } {
  const rows: TechRow[] = [];
  const panels = parsePanels(p.panels);
  const dcKw = panels ? (panels.count * panels.watts) / 1000 : null;
  const acKw = parseAcKw(p.inverter);
  if (dcKw !== null) {
    rows.push({ label: 'Fuqia DC', value: `${formatAl(dcKw, 2)} kWp` });
  } else if (p.capacityKw !== null) {
    rows.push({
      label: 'Fuqia e sistemit',
      value: `${formatAl(p.capacityKw, 2)} kWp`,
    });
  }
  if (acKw !== null) {
    rows.push({ label: 'Fuqia AC', value: `${formatAl(acKw, 2)} kW` });
  }
  if (dcKw !== null && acKw !== null && acKw > 0) {
    rows.push({ label: 'Raporti DC/AC', value: formatAl(dcKw / acKw, 2) });
  }
  if (p.panels) rows.push({ label: 'Panele', value: p.panels });
  if (p.inverter) rows.push({ label: 'Inverterët', value: p.inverter });
  if (p.roofDescription) {
    rows.push({ label: 'Montimi', value: p.roofDescription });
  }
  const techCount = rows.length;
  rows.push({ label: 'Lidhja', value: p.connectionLabel });
  // A battery only when it is known: a size, or "on the grid, no battery".
  if (p.batteryKwh !== null && p.batteryKwh > 0) {
    rows.push({ label: 'Bateria', value: `${formatAl(p.batteryKwh, 2)} kWh` });
  } else if (p.connection === GridConnection.ON_GRID || p.batteryKwh === 0) {
    rows.push({ label: 'Bateria', value: 'Pa bateri' });
  }
  if (p.monthlyConsumptionKwh !== null) {
    rows.push({
      label: 'Konsumi mujor',
      value: `${formatAl(p.monthlyConsumptionKwh)} kWh`,
    });
  }
  if (techCount === 0) {
    return {
      fallback: true,
      rows: [
        { label: 'Klienti', value: p.clientName },
        {
          label: 'Fuqia',
          value:
            p.capacityKw === null
              ? 'E pacaktuar'
              : `${formatAl(p.capacityKw, 2)} kWp`,
        },
        { label: 'Kodi', value: p.code || '—' },
      ],
    };
  }
  return { rows, fallback: false };
}

// ---------- The work card ----------

export interface WorkStep {
  key: string;
  code: string | null;
  label: string;
  /** null: unknown, then `note` says why (a dependency or a state). */
  percent: number | null;
  note: string | null;
  done: boolean;
}

/** "756 nga 1.152 panele" → { done: 756, total: 1152, unit: 'panele' }. */
export function parseMeasure(text: string | null) {
  const m = text?.match(/^\s*([\d.,]+)\s+nga\s+([\d.,]+)\s*(.*)$/);
  if (!m) return null;
  const done = parseAl(m[1] ?? '');
  const total = parseAl(m[2] ?? '');
  if (done === null || total === null || total <= 0) return null;
  return { done, total, unit: (m[3] ?? '').trim() };
}

/** The field phases of a started Fazat plan, as the work card's steps. */
export function planWorkSteps(plan: FazatPlan): WorkStep[] {
  return plan.phases
    .filter((p) => p.section === 'terren')
    .map((p) => {
      const done = p.status === 'kryer' || p.pct >= 100;
      const waitsFor = p.dependsOn.filter((d) => !d.done);
      const lastWait = waitsFor.at(-1);
      const blocked = !done && p.pct === 0 && lastWait !== undefined;
      return {
        key: p.code,
        code: p.nr,
        label: p.title,
        percent: blocked ? null : Math.round(p.pct),
        note: blocked && lastWait ? `Pas hapit ${lastWait.nr}` : p.progressText,
        done,
      };
    });
}

/** Without a plan: the stage's checklist (its own codes, e.g. 4.1–4.6). */
export function checklistWorkSteps(items: IChecklistItem[]): WorkStep[] {
  return items.map((i) => {
    const measured =
      i.target !== null && i.target > 0 && i.progress !== null
        ? Math.min(100, Math.round((i.progress / i.target) * 100))
        : null;
    const percent =
      i.state === ChecklistState.DONE
        ? 100
        : i.state === ChecklistState.TODO
          ? 0
          : measured;
    return {
      key: String(i.id),
      code: i.code,
      label: i.label,
      percent,
      note:
        i.note ??
        (i.state === ChecklistState.PARTIAL && measured === null
          ? 'Pjesërisht'
          : null),
      done: i.state === ChecklistState.DONE,
    };
  });
}

export const firstOpenStep = (steps: WorkStep[]) =>
  steps.findIndex((s) => !s.done);

// ---------- Kërkon vëmendje ----------

export interface AttentionItem {
  key: string;
  title: string;
  detail: string;
  tone: 'danger' | 'warning' | 'info';
}

/** Warnings (serious first), then what the project waits for (oldest first). */
export function attentionItems(
  alerts: IProjectAlert[],
  waits: IWaitItem[],
): AttentionItem[] {
  const rank = { DANGER: 0, WARNING: 1, INFO: 2 } as const;
  const fromAlerts = [...alerts]
    .sort((a, b) => rank[a.level] - rank[b.level])
    .map((a): AttentionItem => ({
      key: `a-${a.key}`,
      title: a.short || a.text,
      detail: a.text,
      tone:
        a.level === 'DANGER'
          ? 'danger'
          : a.level === 'WARNING'
            ? 'warning'
            : 'info',
    }));
  const fromWaits = [...waits]
    .sort((a, b) => b.days - a.days)
    .map((w): AttentionItem => ({
      key: `w-${w.key}`,
      title: `Pritet nga ${w.who}`,
      detail: `${w.what} · ${w.days === 1 ? '1 ditë' : `${w.days} ditë`}`,
      tone: 'warning',
    }));
  return [...fromAlerts, ...fromWaits];
}
