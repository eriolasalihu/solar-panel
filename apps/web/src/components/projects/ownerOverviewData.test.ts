import { describe, expect, it } from 'vitest';

/** The item at `i`, failing the test when it is missing. */
const at = <T>(items: T[], i: number): T => {
  const value = items[i];
  if (value === undefined) throw new Error(`no item ${i}`);
  return value;
};
import {
  ChecklistState,
  GridConnection,
  InvoiceStatus,
  IssueStatus,
  ProjectEventKind,
  ProjectEventStatus,
  ProjectStage,
  type IChecklistItem,
  type IInvoice,
  type IProjectEvent,
  type IProjectFile,
  type IProjectIssue,
} from '@/interfaces';
import type { TripView } from '@/features/transporti/api/transporti';
import type {
  FazatPlan,
  FazaView,
} from '@/features/terreni/shared/terreni-fazat';
import {
  attentionItems,
  checklistWorkSteps,
  fileGroups,
  firstOpenStep,
  issueSummary,
  mergeTeam,
  moneySummary,
  nearDayWord,
  nextSevenDays,
  orderTrips,
  parseAcKw,
  parseMeasure,
  parsePanels,
  planWorkSteps,
  recentHistory,
  storedFiles,
  technicalRows,
} from './ownerOverviewData';

// Wednesday 23 December 2026, 10:00 local.
const NOW = new Date(2026, 11, 23, 10, 0);

const event = (
  id: number,
  date: string,
  time: string | null,
  status = ProjectEventStatus.PLANNED,
): IProjectEvent => ({
  id,
  projectId: 1,
  date,
  time,
  title: `E${id}`,
  note: null,
  kind: ProjectEventKind.OTHER,
  status,
});

describe('nextSevenDays', () => {
  it('keeps today inclusive to today + 7 exclusive, by date then time', () => {
    const events = [
      event(1, '2026-12-22', '09:00'), // yesterday
      event(2, '2026-12-23', '13:00'),
      event(3, '2026-12-23', '08:00'),
      event(4, '2026-12-29', null), // day six
      event(5, '2026-12-30', '08:00'), // day seven: out
      event(6, '2026-12-24', '10:00', ProjectEventStatus.DONE), // not planned
      event(7, '2026-12-23', null),
    ];
    expect(nextSevenDays(events, NOW).map((e) => e.id)).toEqual([3, 2, 7, 4]);
  });

  it('names today and tomorrow', () => {
    expect(nearDayWord('2026-12-23', NOW)).toBe('Sot');
    expect(nearDayWord('2026-12-24', NOW)).toBe('Nesër');
    expect(nearDayWord('2026-12-25', NOW)).toBeNull();
  });

  it('crosses the year end by calendar days', () => {
    const late = new Date(2026, 11, 28, 23, 30);
    const ids = nextSevenDays(
      [event(1, '2027-01-03', null), event(2, '2027-01-04', null)],
      late,
    ).map((e) => e.id);
    expect(ids).toEqual([1]);
  });
});

describe('recentHistory', () => {
  it('shows five, newest first', () => {
    const entries = Array.from({ length: 7 }, (_, i) => ({
      date: `2026-12-${String(10 + i).padStart(2, '0')}T10:00:00Z`,
      text: `t${i}`,
      person: null,
    }));
    const got = recentHistory(entries);
    expect(got).toHaveLength(5);
    expect(at(got, 0).text).toBe('t6');
  });
});

const file = (
  id: number,
  category: string | null,
  reportId: number | null = null,
) => ({ id, category, reportId }) as IProjectFile;

describe('documents', () => {
  it('counts stored files without report attachments', () => {
    const files = [file(1, 'Oferta'), file(2, 'Kontrata'), file(3, null, 9)];
    expect(storedFiles(files)).toHaveLength(2);
  });

  it('groups by category, files without one last', () => {
    expect(
      fileGroups([
        file(1, null),
        file(2, 'Leje'),
        file(3, 'Leje'),
        file(4, 'Oferta'),
      ]),
    ).toEqual([
      { label: 'Leje', count: 2 },
      { label: 'Oferta', count: 1 },
      { label: 'Të tjera', count: 1 },
    ]);
  });
});

describe('issueSummary', () => {
  it('counts open, shows the two newest, counts resolved', () => {
    const issue = (id: number, status: IssueStatus, createdAt: string) =>
      ({ id, status, createdAt, title: `P${id}` }) as IProjectIssue;
    const s = issueSummary([
      issue(1, IssueStatus.OPEN, '2026-12-01'),
      issue(2, IssueStatus.RESOLVED, '2026-12-02'),
      issue(3, IssueStatus.OPEN, '2026-12-07'),
      issue(4, IssueStatus.OPEN, '2026-12-05'),
    ]);
    expect(s.openCount).toBe(3);
    expect(s.top.map((i) => i.id)).toEqual([3, 4]);
    expect(s.resolvedCount).toBe(1);
  });
});

describe('orderTrips', () => {
  it('puts open trips first by day, then received newest first', () => {
    const trip = (id: number, status: TripView['status'], day: string) =>
      ({ id, status, day, windowFrom: '08:00' }) as TripView;
    const got = orderTrips([
      trip(1, 'MBYLLUR', '2026-12-01'),
      trip(2, 'PLANIFIKUAR', '2026-12-28'),
      trip(3, 'DOREZUAR', '2026-12-10'),
      trip(4, 'NE_RRUGE', '2026-12-23'),
      trip(5, 'ANULUAR', '2026-12-24'),
    ]);
    expect(got.map((t) => t.id)).toEqual([4, 2, 3, 1]);
  });
});

describe('moneySummary', () => {
  it('separates the contract, cash collected and future billing', () => {
    const inv = (id: number, status: InvoiceStatus, dueDate: string) =>
      ({ id, status, dueDate, amountEur: 100 }) as IInvoice;
    const s = moneySummary(
      [
        inv(3, InvoiceStatus.OPEN, '2027-02-01'),
        inv(1, InvoiceStatus.PAID, '2026-10-01'),
        inv(2, InvoiceStatus.PAID, '2026-11-01'),
        inv(4, InvoiceStatus.CANCELLED, '2026-09-01'),
      ],
      { paidEur: 306446, balanceEur: 0, overdueEur: 0, uninvoicedEur: 131334 },
      437780,
    );
    expect(s.count).toBe(3);
    expect(s.paidCount).toBe(2);
    expect(s.next?.id).toBe(3);
    expect(s.collectedPercent).toBe(70);
    expect(s.futureEur).toBe(131334);
  });

  it('gives no percent without a contract value', () => {
    expect(
      moneySummary(
        [],
        { paidEur: 0, balanceEur: 0, overdueEur: 0, uninvoicedEur: null },
        null,
      ).collectedPercent,
    ).toBeNull();
  });
});

describe('initials', () => {
  it('skips separators', async () => {
    const { initials } = await import('./ownerOverviewData');
    expect(initials('Nënkontraktori · Besi')).toBe('NB');
    expect(initials('')).toBe('?');
  });
});

describe('mergeTeam', () => {
  it('merges the lead and manager into one row and lists phases', () => {
    const vigan = { id: 1, fullName: 'Vigan Krasniqi' };
    const rroni = { id: 2, fullName: 'Rroni' };
    const team = mergeTeam({
      lead: vigan,
      manager: vigan,
      phases: [
        { nr: '1', responsible: rroni, helper: null },
        { nr: '4', responsible: rroni, helper: vigan },
      ],
    });
    expect(team).toHaveLength(2);
    expect(at(team, 0)).toMatchObject({
      initials: 'VK',
      role: 'Drejton projektin · menaxher · ndihmon në faza 4',
    });
    expect(at(team, 1).role).toBe('Fazat 1 dhe 4');
  });
});

describe('technical card', () => {
  it('works out DC power and the DC/AC ratio, keeping precision', () => {
    expect(parsePanels('1.152 × 580 W')).toEqual({ count: 1152, watts: 580 });
    expect(parseAcKw('6 × 100 kW')).toBe(600);
    expect(parseAcKw('Huawei SUN2000-100KTL')).toBeNull();
    const t = technicalRows({
      clientName: 'Klienti',
      code: 'PRJ-1',
      capacityKw: 668.16,
      panels: '1.152 × 580 W',
      inverter: '6 × 100 kW',
      roofDescription: null,
      connection: GridConnection.ON_GRID,
      batteryKwh: null,
      monthlyConsumptionKwh: null,
      connectionLabel: 'Me rrjetin',
    });
    expect(t.fallback).toBe(false);
    expect(t.rows).toContainEqual({ label: 'Fuqia DC', value: '668,16 kWp' });
    expect(t.rows).toContainEqual({ label: 'Fuqia AC', value: '600 kW' });
    expect(t.rows).toContainEqual({ label: 'Raporti DC/AC', value: '1,11' });
    expect(t.rows).toContainEqual({ label: 'Bateria', value: 'Pa bateri' });
  });

  it('leaves the battery out when unknown', () => {
    const t = technicalRows({
      clientName: 'K',
      code: 'C',
      capacityKw: 10,
      panels: null,
      inverter: null,
      roofDescription: null,
      connection: GridConnection.HYBRID,
      batteryKwh: null,
      monthlyConsumptionKwh: null,
      connectionLabel: 'Hibrid',
    });
    expect(t.rows.some((r) => r.label === 'Bateria')).toBe(false);
  });

  it('falls back to client, power and code with no technical data', () => {
    const t = technicalRows({
      clientName: 'Gama',
      code: 'PRJ-9',
      capacityKw: null,
      panels: null,
      inverter: null,
      roofDescription: null,
      connection: GridConnection.HYBRID,
      batteryKwh: null,
      monthlyConsumptionKwh: null,
      connectionLabel: 'Hibrid',
    });
    expect(t.fallback).toBe(true);
    expect(t.rows).toEqual([
      { label: 'Klienti', value: 'Gama' },
      { label: 'Fuqia', value: 'E pacaktuar' },
      { label: 'Kodi', value: 'PRJ-9' },
    ]);
  });
});

describe('work steps', () => {
  it('reads a measured step', () => {
    expect(parseMeasure('756 nga 1.152 panele')).toEqual({
      done: 756,
      total: 1152,
      unit: 'panele',
    });
    expect(parseMeasure('pa matje')).toBeNull();
  });

  it('turns the field phases into steps; a blocked one shows its dependency', () => {
    const phase = (p: Partial<FazaView>) =>
      ({
        section: 'terren',
        status: 'pa_filluar',
        pct: 0,
        dependsOn: [],
        progressText: null,
        ...p,
      }) as FazaView;
    const plan = {
      phases: [
        phase({ code: 'p', nr: '7.0', title: 'Projektimi', section: 'para' }),
        phase({
          code: 'a',
          nr: '7.1',
          title: 'Punishtja',
          status: 'kryer',
          pct: 100,
        }),
        phase({
          code: 'b',
          nr: '7.4',
          title: 'Panelet',
          status: 'ne_pune',
          pct: 65.6,
          progressText: '756 nga 1.152 panele',
        }),
        phase({
          code: 'c',
          nr: '7.7',
          title: 'Komisionimi',
          dependsOn: [{ code: 'x', nr: '7.6', title: 'Fund', done: false }],
        }),
      ],
    } as unknown as FazatPlan;
    const steps = planWorkSteps(plan);
    expect(steps.map((s) => s.code)).toEqual(['7.1', '7.4', '7.7']);
    expect(at(steps, 1)).toMatchObject({
      percent: 66,
      note: '756 nga 1.152 panele',
    });
    expect(at(steps, 2)).toMatchObject({
      percent: null,
      note: 'Pas hapit 7.6',
    });
    expect(firstOpenStep(steps)).toBe(1);
  });

  it('keeps the checklist codes without a plan', () => {
    const item = (code: string, state: ChecklistState, extra = {}) =>
      ({
        id: Number(code.replace('.', '')),
        stage: ProjectStage.INSTALLATION,
        code,
        label: code,
        state,
        note: null,
        target: null,
        progress: null,
        ...extra,
      }) as IChecklistItem;
    const steps = checklistWorkSteps([
      item('4.1', ChecklistState.DONE),
      item('4.2', ChecklistState.PARTIAL, { target: 1152, progress: 756 }),
      item('4.3', ChecklistState.PARTIAL),
      item('4.4', ChecklistState.TODO),
    ]);
    expect(steps.map((s) => s.percent)).toEqual([100, 66, null, 0]);
    expect(at(steps, 2).note).toBe('Pjesërisht');
  });
});

describe('attentionItems', () => {
  it('puts serious warnings first, then the longest waits', () => {
    const items = attentionItems(
      [
        {
          key: 'w',
          level: 'WARNING',
          projectId: 1,
          text: 'W',
          projectTitle: '',
          short: 'w',
        },
        {
          key: 'd',
          level: 'DANGER',
          projectId: 1,
          text: 'D',
          projectTitle: '',
          short: 'd',
        },
      ],
      [
        {
          key: 'a',
          id: 1,
          who: 'KEDS',
          what: 'Leja',
          project: { id: 1, title: '' },
          since: '',
          days: 2,
          source: 'DEPENDENCY',
        },
        {
          key: 'b',
          id: 2,
          who: 'Klienti',
          what: 'Avansi',
          project: { id: 1, title: '' },
          since: '',
          days: 9,
          source: 'DEPENDENCY',
        },
      ],
    );
    expect(items.map((i) => i.key)).toEqual(['a-d', 'a-w', 'w-b', 'w-a']);
    expect(at(items, 2).title).toBe('Pritet nga Klienti');
  });
});
