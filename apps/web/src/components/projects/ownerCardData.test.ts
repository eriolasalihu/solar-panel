import { describe, expect, it } from 'vitest';

/** The item at `i`, failing the test when it is missing. */
const at = <T>(items: T[], i: number): T => {
  const value = items[i];
  if (value === undefined) throw new Error(`no item ${i}`);
  return value;
};
import {
  ChecklistState,
  ProjectStage,
  ProjectStatus,
  type IChecklistItem,
} from '@/interfaces';
import {
  checklistProgress,
  nextAction,
  ownerProgress,
  phaseLook,
  phasePlanLines,
  powerText,
  statusPill,
  valueText,
  warningsLabel,
  weightedProgress,
  type EffortPlanRow,
} from './ownerCardData';

const S = ProjectStage;

// The brief's test case (Fabrika Vushtrri): its shares apply to it only.
const PLAN: EffortPlanRow[] = [
  { stage: S.REQUEST, plannedPersonHours: 64 },
  { stage: S.OFFER, plannedPersonHours: 256 },
  { stage: S.MATERIAL, plannedPersonHours: 224 },
  { stage: S.INSTALLATION, plannedPersonHours: 2400 },
  { stage: S.HANDOVER, plannedPersonHours: 256 },
];
const pcts = (a: number, b: number, c: number, d: number, e: number) => ({
  [S.REQUEST]: a,
  [S.OFFER]: b,
  [S.MATERIAL]: c,
  [S.INSTALLATION]: d,
  [S.HANDOVER]: e,
});

let nextId = 1;
const item = (stage: ProjectStage, state: ChecklistState): IChecklistItem => ({
  id: nextId++,
  stage,
  code: null,
  label: 'Hap',
  description: null,
  owner: null,
  position: 0,
  state,
  note: null,
  target: null,
  progress: null,
  unit: null,
  doneAt: null,
  doneBy: null,
});
const emptyList = () =>
  ({
    [S.REQUEST]: [],
    [S.OFFER]: [],
    [S.MATERIAL]: [],
    [S.INSTALLATION]: [],
    [S.HANDOVER]: [],
  }) as Record<ProjectStage, IChecklistItem[]>;

describe('weightedProgress (plan A)', () => {
  it('gives 60.6 for the example', () => {
    const r = weightedProgress(PLAN, pcts(100, 100, 80, 60, 0));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.overall).toBe(60.6);
    expect(r.weights[S.REQUEST]).toBeCloseTo(0.02);
    expect(r.points[S.REQUEST]).toBeCloseTo(2);
    expect(r.points[S.INSTALLATION]).toBeCloseTo(45);
    expect(r.points[S.MATERIAL]).toBeCloseTo(5.6);
  });

  it('gives 92 with only the first four phases done', () => {
    const r = weightedProgress(PLAN, pcts(100, 100, 100, 100, 0));
    expect(r.ok && r.overall).toBe(92);
  });

  it('gives 100 only when all five are done', () => {
    const r = weightedProgress(PLAN, pcts(100, 100, 100, 100, 100));
    expect(r.ok && r.overall).toBe(100);
  });

  it('caps at 99.9 while a phase is unfinished', () => {
    const r = weightedProgress(PLAN, pcts(100, 100, 100, 100, 99.99));
    expect(r.ok && r.overall).toBe(99.9);
  });

  it.each([
    ['a missing phase', PLAN.slice(0, 4)],
    ['a repeated phase', [...PLAN.slice(0, 4), { ...at(PLAN, 0) }]],
    [
      'zero hours',
      PLAN.map((r, i) => (i === 2 ? { ...r, plannedPersonHours: 0 } : r)),
    ],
    [
      'negative hours',
      PLAN.map((r, i) => (i === 2 ? { ...r, plannedPersonHours: -5 } : r)),
    ],
    [
      'infinite hours',
      PLAN.map((r, i) =>
        i === 2 ? { ...r, plannedPersonHours: Number.POSITIVE_INFINITY } : r,
      ),
    ],
  ])('is invalid with %s', (_, plan) => {
    expect(weightedProgress(plan, pcts(100, 100, 80, 60, 0)).ok).toBe(false);
  });

  it('is invalid with a percent out of range or unknown', () => {
    expect(weightedProgress(PLAN, pcts(100, 100, 120, 60, 0)).ok).toBe(false);
    expect(weightedProgress(PLAN, pcts(100, 100, Number.NaN, 60, 0)).ok).toBe(
      false,
    );
    expect(
      weightedProgress(PLAN, { ...pcts(100, 100, 80, 60, 0), [S.OFFER]: null })
        .ok,
    ).toBe(false);
  });
});

describe('ownerProgress', () => {
  it('shows the example as 60,6% and 2/5 faza with the plan', () => {
    const p = ownerProgress(
      { checklist: emptyList() },
      PLAN,
      pcts(100, 100, 80, 60, 0),
    );
    expect(p.method).toBe('plan');
    expect(p.overallText).toBe('60,6%');
    expect(p.complete).toBe(2);
    const first = at(p.phases, 0);
    expect(phasePlanLines(first)).toEqual([
      '64 orë të planifikuara',
      'Pesha në projekt 2%',
      'Kontributi 2 pikë përqindjeje',
    ]);
    expect(phasePlanLines(at(p.phases, 3))).toEqual([
      '2.400 orë të planifikuara',
      'Pesha në projekt 75%',
      'Kontributi 45 pikë përqindjeje',
    ]);
  });

  it('never falls back to another method for a broken plan', () => {
    const p = ownerProgress(
      { checklist: emptyList() },
      PLAN.slice(0, 3),
      pcts(100, 100, 80, 60, 0),
    );
    expect(p.method).toBe('invalid-plan');
    expect(p.overallText).toBe('—');
    expect(p.phases.every((x) => x.percent === null && x.weight === null)).toBe(
      true,
    );
    expect(phasePlanLines(at(p.phases, 0))).toBeNull();
  });

  it('uses the checklist without a plan; partial items stay open', () => {
    const list = emptyList();
    list[S.REQUEST] = [
      item(S.REQUEST, ChecklistState.DONE),
      item(S.REQUEST, ChecklistState.DONE),
    ];
    list[S.OFFER] = [
      item(S.OFFER, ChecklistState.DONE),
      item(S.OFFER, ChecklistState.PARTIAL),
    ];
    const p = ownerProgress({ checklist: list });
    expect(p.method).toBe('checklist');
    expect(p.overall).toBe(75);
    expect(p.overallText).toBe('75%');
    expect(at(p.phases, 0).percent).toBe(100);
    expect(at(p.phases, 1).percent).toBe(50);
    // An empty stage is unknown, not zero.
    expect(at(p.phases, 2).percent).toBeNull();
    expect(p.complete).toBe(1);
    expect(p.basis).toContain('3 nga 4');
  });

  it('keeps a genuine zero apart from unknown', () => {
    const list = emptyList();
    list[S.REQUEST] = [
      item(S.REQUEST, ChecklistState.TODO),
      item(S.REQUEST, ChecklistState.TODO),
    ];
    const p = ownerProgress({ checklist: list });
    expect(p.overall).toBe(0);
    expect(p.overallText).toBe('0%');
    expect(at(p.phases, 0).percent).toBe(0);
    expect(at(p.phases, 1).percent).toBeNull();
  });

  it('shows — with an empty checklist everywhere', () => {
    const p = ownerProgress({ checklist: emptyList() });
    expect(p.overall).toBeNull();
    expect(p.overallText).toBe('—');
    expect(p.complete).toBe(0);
  });

  it('caps at 99 until every recorded item is done', () => {
    const list = emptyList();
    list[S.REQUEST] = Array.from({ length: 199 }, () =>
      item(S.REQUEST, ChecklistState.DONE),
    );
    list[S.OFFER] = [item(S.OFFER, ChecklistState.TODO)];
    expect(ownerProgress({ checklist: list }).overall).toBe(99);
    expect(checklistProgress(list).phases[S.REQUEST].percent).toBe(100);
  });
});

describe('phaseLook', () => {
  it('applies the rules in order', () => {
    expect(phaseLook(0, 3, 100)).toEqual({ tone: 'done', label: 'Përfunduar' });
    expect(phaseLook(3, 3, 100).tone).toBe('done');
    expect(phaseLook(3, 3, 60)).toEqual({ tone: 'current', label: 'Në punë' });
    expect(phaseLook(4, 3, 0)).toEqual({ tone: 'future', label: 'Në vijim' });
    expect(phaseLook(2, 3, 80)).toEqual({
      tone: 'earlier',
      label: 'E paplotë',
    });
    expect(phaseLook(2, 3, null).tone).toBe('earlier');
  });
});

describe('the action panel', () => {
  it('shows the delay in days, else the status', () => {
    expect(statusPill({ daysLate: 4, status: ProjectStatus.LATE })).toEqual({
      text: '4 ditë vonesë',
      tone: 'late',
    });
    expect(
      statusPill({ daysLate: 0, status: ProjectStatus.ON_TIME }).text,
    ).toBe('Në kohë');
  });

  it('uses the next step, or says why there is none', () => {
    expect(
      nextAction({
        nextStep: 'Zëvendëso 4 panelet',
        checklistProgress: { done: 3, total: 6 },
      }),
    ).toEqual({
      text: 'Zëvendëso 4 panelet',
      known: true,
      steps: { done: 3, total: 6 },
    });
    expect(
      nextAction({ nextStep: null, checklistProgress: { done: 2, total: 2 } })
        .text,
    ).toBe('Lista e plotësuar');
    expect(
      nextAction({ nextStep: '  ', checklistProgress: { done: 0, total: 0 } }),
    ).toEqual({ text: 'Pa hap të caktuar', known: false, steps: null });
  });

  it('counts warnings in Albanian', () => {
    expect(warningsLabel(1)).toBe('1 paralajmërim');
    expect(warningsLabel(3)).toBe('3 paralajmërime');
  });
});

describe('the figures', () => {
  it('formats power and value, keeping zeros', () => {
    expect(powerText(668.16)).toBe('668,16 kWp');
    expect(powerText(0)).toBe('0 kWp');
    expect(powerText(null)).toBe('E pacaktuar');
    expect(valueText(437780, S.INSTALLATION)).toBe('437.780 €');
    expect(valueText(0, S.OFFER)).toBe('0 €');
    expect(valueText(null, S.REQUEST)).toBe('Ende pa ofertë');
    expect(valueText(null, S.OFFER)).toBe('E pacaktuar');
  });
});
