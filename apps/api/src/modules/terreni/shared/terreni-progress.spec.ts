import { readFileSync } from 'fs';
import { join } from 'path';
import {
  BLUEPRINT_COUNTS,
  BlueprintJson,
  templateFromBlueprint,
} from './terreni-blueprint';
import {
  addWorkdays,
  applyLines,
  emptyPhaseState,
  EngineTemplate,
  findPhase,
  fmtQty,
  forecastDate,
  hartaTotals,
  phaseProgress,
  PhaseState,
  projectProgress,
  ProjectState,
  rate7d,
  segmentsFromLength,
  syncSegments,
  syncTables,
  tablesFromBlocks,
  warnings,
  hardViolations,
} from './terreni-progress';

// The fixtures of SPEC §5.8: the prototype's Drenas numbers on 9 Nov 2026.
const TODAY = '2026-11-09';

const blueprint: BlueprintJson = JSON.parse(
  readFileSync(
    join(
      __dirname,
      '../../../../../..',
      'docs/terreni-toke/blueprint-toke.json',
    ),
    'utf8',
  ),
);
const template: EngineTemplate = templateFromBlueprint(blueprint);

const QUANTITIES = {
  panele: 2080,
  tabela: 40,
  pila: 280,
  invertere: 10,
  kanale: 850,
  rrethoja: 620,
  senzore: 3,
  stringje: 80,
};

type PhasePatch = Partial<PhaseState> & {
  stepQty?: Record<string, number | boolean>;
};

const phase = (code: string, patch: PhasePatch): PhaseState => {
  const base = emptyPhaseState(findPhase(template, code)!);
  const { stepQty, ...rest } = patch;
  const steps = base.steps.map((s) => {
    const v = stepQty?.[s.code];
    if (typeof v === 'number') return { ...s, doneQty: v };
    if (typeof v === 'boolean') return { ...s, isDone: v };
    return s;
  });
  return { ...base, ...rest, steps };
};

const kryer = (code: string, extra: PhasePatch = {}) =>
  phase(code, { status: 'kryer', ...extra });

/** The Drenas project as the prototype shows it. */
function drenas(
  options = { kontejneri: true, rrethoja: true, trafostacioni: true },
): ProjectState {
  return {
    options,
    quantities: QUANTITIES,
    workdays: [1, 2, 3, 4, 5, 6],
    phases: [
      kryer('P1'),
      kryer('P2'),
      kryer('P3'),
      kryer('P4'),
      kryer('P5'),
      kryer('P6'),
      kryer('P7'),
      kryer('F1', {
        planStart: '2026-10-19',
        planEnd: '2026-10-23',
        stepQty: { 'F1.1': true, 'F1.2': true, 'F1.3': true, 'F1.4': true },
      }),
      kryer('F2', {
        planStart: '2026-10-21',
        planEnd: '2026-11-01',
        doneQty: 620,
      }),
      phase('F3', {
        status: 'ne_pune',
        planStart: '2026-10-26',
        planEnd: '2026-12-05',
        stepQty: {
          'F3.1': 196,
          'F3.2': 24,
          'F3.3': 20,
          'F3.4': 18,
          'F3.5': 16,
          'F3.6': 12,
        },
      }),
      phase('F4', {
        status: 'ne_pune',
        planStart: '2026-11-04',
        planEnd: '2026-12-19',
        doneQty: 416,
        stepQty: { 'F4.1': 6 },
      }),
      phase('F5', {
        status: 'ne_pune',
        planStart: '2026-11-09',
        planEnd: '2026-11-28',
        stepQty: { 'F5.1': 4 },
      }),
      phase('F6', {
        status: 'ne_pune',
        planStart: '2026-11-02',
        planEnd: '2026-11-21',
        doneQty: 320,
        stepQty: { 'F6.1': true, 'F6.2': true },
      }),
      phase('F7', {
        status: 'ne_pune',
        planStart: '2026-11-05',
        planEnd: '2026-12-05',
        stepQty: {
          'F7.1': 180,
          'F7.2': 180,
          'F7.3': 120,
          'F7.4': 120,
          'F7.5': 90,
          'F7.6': 60,
          'F7.7': 60,
        },
      }),
      phase('F8', { planStart: '2026-12-08', planEnd: '2026-12-10' }),
      phase('F9', { planStart: '2026-11-17', planEnd: '2026-12-12' }),
      phase('F10', { planStart: '2026-12-08', planEnd: '2026-12-19' }),
      phase('F11', { planStart: '2026-12-15', planEnd: '2026-12-23' }),
      phase('F12', { planStart: '2027-01-06', planEnd: '2027-01-09' }),
    ],
  };
}

const progressOf = (
  state: ProjectState,
  code: string,
  deltas?: { date: string; qty: number }[],
) =>
  phaseProgress(
    findPhase(template, code)!,
    state.phases.find((p) => p.code === code)!,
    state,
    {
      today: TODAY,
      deltas,
    },
  );

describe('Terreni blueprint template', () => {
  it('has the 19 phases, 51 sub-steps and 51 check proposals of the pack', () => {
    expect(template.phases).toHaveLength(BLUEPRINT_COUNTS.phases);
    expect(template.phases.flatMap((p) => p.steps)).toHaveLength(
      BLUEPRINT_COUNTS.steps,
    );
    expect(template.phases.flatMap((p) => p.checks)).toHaveLength(
      BLUEPRINT_COUNTS.checks,
    );
    expect(template.phases.map((p) => p.code)).toEqual([
      'P1',
      'P2',
      'P3',
      'P4',
      'P5',
      'P6',
      'P7',
      'F1',
      'F2',
      'F3',
      'F4',
      'F5',
      'F6',
      'F7',
      'F8',
      'F9',
      'F10',
      'F11',
      'F12',
    ]);
    expect(
      template.phases.filter((p) => p.isSequential).map((p) => p.code),
    ).toEqual(['F3', 'F5', 'F7']);
  });
});

describe('Progress engine — SPEC §5.8 fixtures', () => {
  it('F3: 196/280 pila, 24, 20, 18, 16, 12/40 tabela -> done 12, pct 0.30, order ok', () => {
    const p = progressOf(drenas(), 'F3');
    expect(p.doneQty).toBe(12);
    expect(p.pct).toBe(0.3);
    expect(p.target).toBe(40);
    expect(p.steps.find((s) => s.code === 'F3.1')).toMatchObject({
      doneQty: 196,
      target: 280,
      pct: 0.7,
    });
    // 24 × 7 = 168 ≤ 196: applying nothing new raises no order warning.
    const result = applyLines(
      template,
      drenas(),
      'F3',
      [{ stepCode: 'F3.1', qtyDelta: 14, checkDone: false }],
      TODAY,
    );
    expect(result.violations).toEqual([]);
    expect(result.phase.steps.find((s) => s.code === 'F3.1')?.doneQty).toBe(
      210,
    );
    expect(result.phase.doneQty).toBe(12);
  });

  it('F7: layers 180,180,120,120,90,60,60 of 850 -> done 60, pct ≈ 0.07, 27 workdays at 30 m/day', () => {
    const deltas = [
      { date: '2026-11-07', qty: 30 },
      { date: '2026-11-09', qty: 30 },
    ];
    const p = progressOf(drenas(), 'F7', deltas);
    expect(p.doneQty).toBe(60);
    expect(p.pct).toBeCloseTo(0.07, 2);
    expect(p.remaining).toBe(790);
    expect(p.rate7d).toBe(30);
    expect(Math.ceil(790 / 30)).toBe(27);
    // 27 Mon–Sat workdays after Monday 9 Nov 2026.
    expect(p.forecastDate).toBe('2026-12-10');
    expect(p.forecastLate).toBe(true);
    expect(p.daysLate).toBe(5);
  });

  it('F4: 416/2080 panels -> pct 0.20', () => {
    const p = progressOf(drenas(), 'F4');
    expect(p.doneQty).toBe(416);
    expect(p.pct).toBe(0.2);
    expect(p.steps.find((s) => s.code === 'F4.1')).toMatchObject({
      doneQty: 6,
      target: 40,
    });
  });

  it('F1: 4/4 checks -> pct 1', () => {
    const p = progressOf(drenas(), 'F1');
    expect(p.stepsApplicable).toBe(4);
    expect(p.stepsDone).toBe(4);
    expect(p.pct).toBe(1);
  });

  it('project: 7 office + F1 + F2 done, the rest in progress, F9 applicable -> 9/19, pct ≈ 0.52', () => {
    const p = projectProgress(template, drenas(), { today: TODAY });
    expect(p.phasesDone).toBe(9);
    expect(p.phasesApplicable).toBe(19);
    expect(p.pct).toBeCloseTo(0.52, 2);
    expect(p.gateOpen).toBe(true);
    expect(p.phasesInProgress).toEqual(['F3', 'F4', 'F5', 'F6', 'F7']);
    expect(p.paraDone).toBe(7);
    expect(p.terrenDone).toBe(2);
  });

  it('project: trafostacioni off -> 19 applicable become 18, 8.9 nuk aplikohet', () => {
    const p = projectProgress(
      template,
      drenas({ kontejneri: true, rrethoja: true, trafostacioni: false }),
      {
        today: TODAY,
      },
    );
    expect(p.phasesApplicable).toBe(18);
    expect(p.phasesDone).toBe(9);
    expect(p.phases.find((x) => x.code === 'F9')).toMatchObject({
      applicable: false,
      status: 'nuk_aplikohet',
    });
  });

  it('submitting F3.2 = 30 tabela when F3.1 = 196 pila (30 × 7 = 210 > 196) is refused with the order message', () => {
    const result = applyLines(
      template,
      drenas(),
      'F3',
      [{ stepCode: 'F3.2', qtyDelta: 6, checkDone: false }],
      TODAY,
    );
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0]).toMatchObject({
      code: 'ORDER',
      stepCode: 'F3.2',
      overridable: true,
    });
    expect(result.violations[0].message).toMatch(/^Radha e detyrueshme/);
    expect(result.violations[0].message).toContain('210 pila');
    expect(result.violations[0].message).toContain('196 pila');
    // With an engineer's reason the same line passes and is reported as overridden.
    const forced = applyLines(
      template,
      drenas(),
      'F3',
      [
        {
          stepCode: 'F3.2',
          qtyDelta: 6,
          checkDone: false,
          overrideReason: 'Pilat e B7 numërohen nesër',
        },
      ],
      TODAY,
    );
    expect(forced.violations).toEqual([]);
    expect(forced.overridden.map((v) => v.code)).toEqual(['ORDER']);
  });
});

describe('Progress engine — rules', () => {
  it('caps a step at its target (warning, overridable)', () => {
    const r = applyLines(
      template,
      drenas(),
      'F3',
      [{ stepCode: 'F3.1', qtyDelta: 100, checkDone: false }],
      TODAY,
    );
    expect(warnings(r).map((v) => v.code)).toEqual(['CAP']);
    expect(hardViolations(r)).toEqual([]);
    expect(r.violations[0].message).toBe(
      'F3.1: 296 pila e kalon objektivin 280 pila.',
    );
  });

  it('refuses a phase-level quantity on a sequential phase', () => {
    const r = applyLines(
      template,
      drenas(),
      'F3',
      [{ stepCode: null, qtyDelta: 2, checkDone: false }],
      TODAY,
    );
    expect(hardViolations(r).map((v) => v.code)).toEqual([
      'PHASE_LEVEL_NOT_ALLOWED',
    ]);
  });

  it('accepts a phase-level quantity on F4 and starts a planned phase', () => {
    const state = drenas();
    const f4 = state.phases.find((p) => p.code === 'F4')!;
    f4.status = 'planifikuar';
    f4.doneQty = 0;
    f4.actualStart = null;
    const r = applyLines(
      template,
      state,
      'F4',
      [{ stepCode: null, qtyDelta: 104, checkDone: false }],
      '2026-11-04',
    );
    expect(r.violations).toEqual([]);
    expect(r.phase).toMatchObject({
      status: 'ne_pune',
      doneQty: 104,
      actualStart: '2026-11-04',
    });
  });

  it('refuses field reports while the gate is closed', () => {
    const state = drenas();
    state.phases.find((p) => p.code === 'P7')!.status = 'ne_pune';
    const r = applyLines(
      template,
      state,
      'F3',
      [{ stepCode: 'F3.1', qtyDelta: 1, checkDone: false }],
      TODAY,
    );
    expect(hardViolations(r).map((v) => v.code)).toEqual(['GATE_CLOSED']);
    expect(r.violations[0].message).toMatch(
      /^Porta e terrenit është e mbyllur/,
    );
    expect(projectProgress(template, state, { today: TODAY }).gateOpen).toBe(
      false,
    );
  });

  it('refuses reports on a phase that is not applicable or already done', () => {
    const off = drenas({
      kontejneri: true,
      rrethoja: false,
      trafostacioni: true,
    });
    const f2 = applyLines(
      template,
      off,
      'F2',
      [{ stepCode: null, qtyDelta: 10, checkDone: false }],
      TODAY,
    );
    expect(f2.violations[0]).toMatchObject({
      code: 'NOT_APPLICABLE',
      message: 'Faza 8.2 nuk aplikohet për këtë projekt.',
    });
    const f1 = applyLines(
      template,
      drenas(),
      'F1',
      [{ stepCode: 'F1.2', qtyDelta: 0, checkDone: true }],
      TODAY,
    );
    expect(f1.violations[0]).toMatchObject({ code: 'PHASE_DONE' });
  });

  it('ticks a check step from a line and refuses a quantity on it', () => {
    const state = drenas();
    const f6 = state.phases.find((p) => p.code === 'F6')!;
    f6.steps = f6.steps.map((s) => ({ ...s, isDone: false }));
    const ok = applyLines(
      template,
      state,
      'F6',
      [{ stepCode: 'F6.1', qtyDelta: 0, checkDone: true }],
      TODAY,
    );
    expect(ok.violations).toEqual([]);
    expect(ok.phase.steps.find((s) => s.code === 'F6.1')?.isDone).toBe(true);
    const bad = applyLines(
      template,
      state,
      'F6',
      [{ stepCode: 'F6.1', qtyDelta: 5, checkDone: false }],
      TODAY,
    );
    expect(bad.violations[0]).toMatchObject({ code: 'QTY_ON_CHECK' });
  });

  it('a step of an option that is off is not applicable, the phase still is', () => {
    const state = drenas({
      kontejneri: false,
      rrethoja: true,
      trafostacioni: true,
    });
    const f1 = state.phases.find((p) => p.code === 'F1')!;
    f1.status = 'ne_pune';
    const p = progressOf(state, 'F1');
    expect(p.applicable).toBe(true);
    expect(p.steps.find((s) => s.code === 'F1.1')?.applicable).toBe(false);
    expect(p.stepsApplicable).toBe(3);
    const r = applyLines(
      template,
      state,
      'F1',
      [{ stepCode: 'F1.1', qtyDelta: 0, checkDone: true }],
      TODAY,
    );
    expect(r.violations[0]).toMatchObject({ code: 'STEP_NOT_APPLICABLE' });
  });

  it('closing a phase needs pct 1 and the approved checks; proposals do not block', () => {
    const p = progressOf(drenas(), 'F3');
    expect(p.canMarkDone).toBe(false);
    expect(p.blockers).toEqual(['Sasia nuk është arritur: 12 nga 40 tabela.']);
    const approved = templateFromBlueprint(
      blueprint,
      undefined,
      () => 'miratuar',
    );
    const f12 = phaseProgress(
      findPhase(approved, 'F12')!,
      emptyPhaseState(findPhase(approved, 'F12')!),
      drenas(),
      {
        today: TODAY,
      },
    );
    expect(f12.checksRequired).toBe(5);
    expect(f12.blockers).toEqual([
      'Kontrollet e miratuara të inxhinierit nuk janë kryer: 0 nga 5.',
    ]);
  });

  it('is late after the planned end, and a done phase is 100 % whatever its numbers', () => {
    const state = drenas();
    const f6 = state.phases.find((p) => p.code === 'F6')!;
    f6.planEnd = '2026-11-08';
    expect(progressOf(state, 'F6').isLate).toBe(true);
    f6.status = 'kryer';
    expect(progressOf(state, 'F6')).toMatchObject({ isLate: false, pct: 1 });
  });
});

describe('Rate and forecast', () => {
  it('averages the approved quantity over the distinct report days of the last 7 days', () => {
    const deltas = [
      { date: '2026-11-02', qty: 100 }, // outside the window (3 Nov – 9 Nov)
      { date: '2026-11-05', qty: 20 },
      { date: '2026-11-05', qty: 10 },
      { date: '2026-11-07', qty: 30 },
    ];
    expect(rate7d(deltas, TODAY)).toBe(30);
    expect(rate7d([], TODAY)).toBeNull();
    expect(rate7d([{ date: '2026-10-30', qty: 5 }], TODAY)).toBeNull();
  });

  it('counts project workdays only (Mon–Sat skips Sundays; Mon–Fri skips both)', () => {
    expect(addWorkdays('2026-11-09', 1, [1, 2, 3, 4, 5, 6])).toBe('2026-11-10');
    expect(addWorkdays('2026-11-14', 1, [1, 2, 3, 4, 5, 6])).toBe('2026-11-16'); // Sat -> Mon
    expect(addWorkdays('2026-11-13', 1, [1, 2, 3, 4, 5])).toBe('2026-11-16'); // Fri -> Mon
    expect(addWorkdays('2026-11-09', 27, [1, 2, 3, 4, 5, 6])).toBe(
      '2026-12-10',
    );
    expect(forecastDate(790, 30, TODAY, [1, 2, 3, 4, 5, 6])).toBe('2026-12-10');
    expect(forecastDate(790, null, TODAY, [1, 2, 3, 4, 5, 6])).toBeNull();
    expect(forecastDate(0, 30, TODAY, [1, 2, 3, 4, 5, 6])).toBe(TODAY);
  });
});

describe('Harta', () => {
  it('builds the tables from the blocks and the segments from the trench length', () => {
    const tables = tablesFromBlocks([
      { id: 'A', tables: 14 },
      { id: 'B', tables: 14 },
      { id: 'C', tables: 12 },
    ]);
    expect(tables).toHaveLength(40);
    expect(tables[0]).toMatchObject({
      label: 'A1',
      block: 'A',
      nr: 1,
      structureStep: 0,
    });
    expect(tables[39].label).toBe('C12');
    const segments = segmentsFromLength(850);
    expect(segments).toHaveLength(17);
    expect(segments[16]).toMatchObject({ segIndex: 16, fromM: 800, toM: 850 });
  });

  it('fills the tables in order from the step totals (the prototype map)', () => {
    const state = drenas();
    const totals = hartaTotals(template, state);
    expect(totals).toMatchObject({
      pilesDone: 196,
      structureDone: [24, 20, 18, 16, 12],
      pilesPerTable: 7,
      panelsDone: 416,
      panelsPerTable: 52,
      clampsDone: 6,
    });
    const tables = syncTables(
      tablesFromBlocks([
        { id: 'A', tables: 14 },
        { id: 'B', tables: 14 },
        { id: 'C', tables: 12 },
      ]),
      totals,
    );
    const atLeast = (k: number) =>
      tables.filter((t) => t.structureStep >= k).length;
    expect([1, 2, 3, 4, 5, 6].map(atLeast)).toEqual([28, 24, 20, 18, 16, 12]);
    expect(
      tables.filter((t) => t.panelsMounted === 52).map((t) => t.label),
    ).toEqual(['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8']);
    expect(tables.filter((t) => t.clampsChecked).map((t) => t.label)).toEqual([
      'A1',
      'A2',
      'A3',
      'A4',
      'A5',
      'A6',
    ]);
  });

  it('honours a line that names its table, then fills the rest in order', () => {
    const tables = syncTables(
      tablesFromBlocks([{ id: 'A', tables: 4 }]),
      {
        pilesDone: 14,
        structureDone: [1, 0, 0, 0, 0],
        pilesPerTable: 7,
        panelsDone: 0,
        panelsPerTable: 52,
        clampsDone: 0,
        trenchOpenM: 0,
        layersM: [],
      },
      [{ phaseCode: 'F3', stepCode: 'F3.2', qtyDelta: 1, tableLabel: 'A3' }],
    );
    // 14 pila = 2 tables with piles: A3 (named, with beams) and A1 (next in order).
    expect(tables.map((t) => t.structureStep)).toEqual([1, 0, 2, 0]);
  });

  it('counts the trench layers per segment and opens the segments the metres reach', () => {
    const state = drenas();
    const segments = syncSegments(
      segmentsFromLength(850),
      hartaTotals(template, state),
    );
    expect(segments.slice(0, 4).map((s) => s.layersDone)).toEqual([7, 4, 2, 0]);
    expect(segments.filter((s) => s.isOpen).length).toBe(6); // 320 m open: 0–300 m
  });
});

describe('Formatting', () => {
  it('writes numbers the Albanian way', () => {
    expect(fmtQty(2080)).toBe('2.080');
    expect(fmtQty(1.2)).toBe('1,2');
    expect(fmtQty(850)).toBe('850');
    expect(fmtQty(12.5)).toBe('12,5');
  });
});
