import { readFileSync } from 'fs';
import { join } from 'path';
import {
  applyRoofLines,
  fieldLabelAt,
  KULM_COUNTS,
  KulmBlueprintJson,
  permitCurrentStep,
  roofFromConfig,
  roofPlaceKind,
  roofQuantities,
  RoofState,
  spreadStrings,
  stringListLabel,
  stringShort,
  templateFromKulm,
  unknownRoofPlaces,
} from './terreni-kulm';
import {
  applyLines,
  emptyPhaseState,
  EngineTemplate,
  findPhase,
  gateOpen,
  hardViolations,
  minPhotosFor,
  phaseProgress,
  PhaseState,
  projectProgress,
  ProjectState,
  warnings,
} from './terreni-progress';

// The fixtures of SPEC-terreni-kulm §5: the demo project of the pack
// ("Demo · Fabrika Ferizaj, 600 kWp") on 19 Nov 2026. The numbers must be
// the ones the 18 reference screens show.
const blueprint: KulmBlueprintJson = JSON.parse(
  readFileSync(
    join(
      __dirname,
      '../../../../../..',
      'docs/terreni-kulm/blueprint-kulm.json',
    ),
    'utf8',
  ),
);
const template: EngineTemplate = templateFromKulm(blueprint);
const demo = blueprint.demoProject;
const TODAY = demo.today;

type PhasePatch = Partial<PhaseState> & {
  stepQty?: Record<string, number | boolean>;
  allSteps?: boolean;
};

const phase = (code: string, patch: PhasePatch): PhaseState => {
  const base = emptyPhaseState(findPhase(template, code)!);
  const { stepQty, allSteps, ...rest } = patch;
  const steps = base.steps.map((s) => {
    const v = stepQty?.[s.code];
    if (typeof v === 'number') return { ...s, doneQty: v };
    if (typeof v === 'boolean') return { ...s, isDone: v };
    return allSteps ? { ...s, isDone: true } : s;
  });
  return { ...base, ...rest, steps };
};

const kryer = (code: string, extra: PhasePatch = {}) =>
  phase(code, { status: 'kryer', allSteps: true, ...extra });

/** The demo project as the reference screens show it. */
function ferizaj(patch: Record<string, PhasePatch> = {}): ProjectState {
  const p = (code: string, base: PhasePatch) =>
    phase(code, { ...base, ...patch[code] });
  return {
    options: {},
    quantities: demo.quantities,
    workdays: [1, 2, 3, 4, 5, 6],
    phases: [
      kryer('P1'),
      kryer('P2'),
      kryer('P3'),
      kryer('P4'),
      p('P5', { status: 'kryer', allSteps: true }),
      p('P6', { status: 'kryer', allSteps: true }),
      kryer('F1', { planStart: '2026-10-26', planEnd: '2026-10-30' }),
      p('F2', {
        status: 'ne_pune',
        planStart: '2026-11-02',
        planEnd: '2026-11-27',
        doneQty: 1368,
        stepQty: {
          'F2.1': 1368,
          'F2.2': 2,
          'F2.3': 2,
          'F2.4': 1,
          'F2.5': 1,
        },
      }),
      p('F3', {
        status: 'ne_pune',
        planStart: '2026-11-09',
        planEnd: '2026-12-01',
        doneQty: 19,
        stepQty: { 'F3.1': 19 },
      }),
      p('F4', {
        status: 'ne_pune',
        planStart: '2026-11-12',
        planEnd: '2026-12-09',
        doneQty: 198,
      }),
      p('F5', {
        status: 'ne_pune',
        planStart: '2026-11-16',
        planEnd: '2026-12-08',
        stepQty: { 'F5.1': 5, 'F5.2': 2, 'F5.4': 96 },
      }),
      p('F6', { planStart: '2026-12-07', planEnd: '2026-12-12' }),
      p('F7', { planStart: '2026-12-14', planEnd: '2026-12-18' }),
    ],
  };
}

/** The roof of the demo: A inspected and cabled, B waiting for inspection, C empty. */
function ferizajRoof(): RoofState {
  const roof = roofFromConfig(
    {
      fields: demo.fields,
      stringsPerInverter: demo.stringsPerInverter,
      panelsPerString: demo.panelsPerString,
    },
    demo.quantities.uprofila,
  );
  const field = (label: string) => roof.fields.find((f) => f.label === label)!;
  Object.assign(field('A'), {
    uprofilaDone: 684,
    endClamps: true,
    midClamps: true,
    boltsInspected: true,
    roofInspected: true,
  });
  Object.assign(field('B'), {
    uprofilaDone: 684,
    endClamps: true,
    midClamps: true,
  });
  roof.strings
    .filter((s) => s.fieldLabel === 'A')
    .forEach((s, i) => {
      s.dcLaid = true;
      if (i < 11) {
        s.panelsMounted = 18;
        s.vocMeasured = true;
      }
    });
  return roof;
}

const pct = (n: number) => Math.round(n * 100);
const progressOf = (state: ProjectState, code: string, deltas = undefined) =>
  phaseProgress(
    findPhase(template, code)!,
    state.phases.find((p) => p.code === code)!,
    state,
    { today: TODAY, deltas },
  );

describe('kulm-v1 template', () => {
  it('has the counts the pack promises', () => {
    expect(blueprint.phases).toHaveLength(KULM_COUNTS.phases);
    expect(blueprint.phases.reduce((n, p) => n + p.steps.length, 0)).toBe(
      KULM_COUNTS.steps,
    );
    expect(blueprint.phases.reduce((n, p) => n + p.checks.length, 0)).toBe(
      KULM_COUNTS.checks,
    );
    expect(
      blueprint.phases.reduce(
        (n, p) => n + (p.guideSteps?.steps.length ?? 0),
        0,
      ),
    ).toBe(KULM_COUNTS.guideSteps);
    expect(blueprint.parallelTrack.steps).toHaveLength(KULM_COUNTS.permitSteps);
  });

  it('has no options, 6 office phases and 7 field phases', () => {
    expect(template.optionKeys).toEqual([]);
    expect(template.phases.filter((p) => p.section === 'para')).toHaveLength(6);
    expect(template.phases.filter((p) => p.section === 'terren')).toHaveLength(
      7,
    );
  });

  it('counts the steps of a checklist guide, not those of a guidance one', () => {
    expect(findPhase(template, 'F1')!.steps).toHaveLength(9);
    expect(findPhase(template, 'F7')!.steps).toHaveLength(10);
    expect(findPhase(template, 'P6')!.steps).toHaveLength(7);
    expect(findPhase(template, 'F4')!.steps).toHaveLength(1);
  });

  it('names the step each quantity phase counts on', () => {
    expect(findPhase(template, 'F2')!.progressStepCode).toBe('F2.1');
    expect(findPhase(template, 'F3')!.progressStepCode).toBe('F3.1');
    expect(findPhase(template, 'F4')!.progressStepCode).toBeNull();
    expect(findPhase(template, 'F5')!.progressStepCode).toBeNull();
  });

  it('asks 1 photo in every roof phase (F7 is the commissioning here)', () => {
    expect(minPhotosFor('F7')).toBe(3);
    expect(minPhotosFor('F7', 'toke-v1')).toBe(3);
    expect(minPhotosFor('F7', 'kulm-v1')).toBe(1);
    expect(minPhotosFor('F4', 'kulm-v1')).toBe(1);
  });
});

describe('fixtures (SPEC §5: the demo project on 19 Nov 2026)', () => {
  const state = ferizaj();

  it('7.2: 1.368 / 2.052 U-profila -> 67%', () => {
    const p = progressOf(state, 'F2');
    expect([p.doneQty, p.target, pct(p.pct)]).toEqual([1368, 2052, 67]);
  });

  it('7.2 sub-phases 7.2.2–7.2.5 count fields', () => {
    const p = progressOf(state, 'F2');
    const row = (code: string) => {
      const s = p.steps.find((x) => x.code === code)!;
      return [s.doneQty, s.target, pct(s.pct)];
    };
    expect(row('F2.2')).toEqual([2, 3, 67]);
    expect(row('F2.4')).toEqual([1, 3, 33]);
    expect(row('F2.5')).toEqual([1, 3, 33]);
  });

  it('7.3: 19 / 57 stringje -> 33%', () => {
    const p = progressOf(state, 'F3');
    expect([p.doneQty, p.target, pct(p.pct)]).toEqual([19, 57, 33]);
  });

  it('7.4: 198 / 1.026 panele -> 19%', () => {
    const p = progressOf(state, 'F4');
    expect([p.doneQty, p.target, pct(p.pct)]).toEqual([198, 1026, 19]);
  });

  it('7.5: the average of the 11 sub-phases -> 16%', () => {
    const p = progressOf(state, 'F5');
    expect(pct(p.pct)).toBe(16);
    expect([p.stepsDone, p.stepsApplicable]).toEqual([1, 11]);
    const s = (code: string) => pct(p.steps.find((x) => x.code === code)!.pct);
    expect([s('F5.1'), s('F5.2'), s('F5.3'), s('F5.4')]).toEqual([
      100, 40, 0, 40,
    ]);
  });

  it('7.1 is done on its 9 proposed steps; 7.6 and 7.7 are at 0%', () => {
    const f1 = progressOf(state, 'F1');
    expect([f1.stepsDone, f1.stepsApplicable, f1.pct]).toEqual([9, 9, 1]);
    expect(progressOf(state, 'F6').pct).toBe(0);
    const f7 = progressOf(state, 'F7');
    expect([f7.stepsDone, f7.stepsApplicable, f7.pct]).toEqual([0, 10, 0]);
  });

  it('project: 7 of 13 phases done, 64%', () => {
    const project = projectProgress(template, state, { today: TODAY });
    expect(project.phasesDone).toBe(demoExpected.phasesDone);
    expect(project.phasesApplicable).toBe(demoExpected.phasesApplicable);
    expect(pct(project.pct)).toBe(demoExpected.projectPct);
    expect(project.gateOpen).toBe(true);
    expect(project.phasesInProgress).toEqual(['F2', 'F3', 'F4', 'F5']);
  });

  it('7.4 at 48 panels a day forecasts 10 Dec: 1 day after the plan', () => {
    const p = phaseProgress(
      findPhase(template, 'F4')!,
      state.phases.find((x) => x.code === 'F4')!,
      state,
      {
        today: TODAY,
        deltas: [
          { date: '2026-11-16', qty: 36 },
          { date: '2026-11-17', qty: 54 },
          { date: '2026-11-18', qty: 48 },
          { date: '2026-11-19', qty: 54 },
        ],
      },
    );
    expect(p.rate7d).toBe(48);
    expect(p.remaining).toBe(828);
    expect(p.forecastDate).toBe('2026-12-10');
    expect(p.forecastLate).toBe(true);
    expect(p.daysLate).toBe(1);
  });

  it('7.2 at 114 U-profiles a day ends 26 Nov, a day before the plan', () => {
    const p = phaseProgress(
      findPhase(template, 'F2')!,
      state.phases.find((x) => x.code === 'F2')!,
      state,
      { today: TODAY, deltas: [{ date: '2026-11-19', qty: 114 }] },
    );
    expect(p.rate7d).toBe(114);
    expect(p.forecastDate).toBe('2026-11-26');
    expect(p.forecastLate).toBe(false);
  });
});

const demoExpected = (
  blueprint.demoProject as unknown as {
    expected: {
      projectPct: number;
      phasesDone: number;
      phasesApplicable: number;
    };
  }
).expected;

describe('rules', () => {
  it('the gate opens when phases 5 and 6 are done', () => {
    expect(gateOpen(template, ferizaj())).toBe(true);
    const closed = ferizaj({ P5: { status: 'ne_pune' } });
    expect(gateOpen(template, closed)).toBe(false);
    const result = applyLines(
      template,
      closed,
      'F2',
      [{ stepCode: 'F2.1', qtyDelta: 10, checkDone: false }],
      TODAY,
    );
    expect(hardViolations(result)[0]?.code).toBe('GATE_CLOSED');
    expect(hardViolations(result)[0]?.message).toBe(blueprint.gate.textClosed);
  });

  it('7.2 takes its quantity on 7.2.1, never on the phase', () => {
    const state = ferizaj();
    const onPhase = applyLines(
      template,
      state,
      'F2',
      [{ stepCode: null, qtyDelta: 114, checkDone: false }],
      TODAY,
    );
    expect(hardViolations(onPhase)[0]?.code).toBe('PHASE_LEVEL_NOT_ALLOWED');
    const onStep = applyLines(
      template,
      state,
      'F2',
      [{ stepCode: 'F2.1', qtyDelta: 114, checkDone: false }],
      TODAY,
    );
    expect(onStep.violations).toEqual([]);
    expect(onStep.phase.doneQty).toBe(1482);
  });

  it('7.4 takes panels on the phase itself', () => {
    const result = applyLines(
      template,
      ferizaj(),
      'F4',
      [{ stepCode: null, qtyDelta: 54, checkDone: false }],
      TODAY,
    );
    expect(result.violations).toEqual([]);
    expect(result.phase.doneQty).toBe(252);
  });

  it('a quantity over its target warns (cap), and passes with a reason', () => {
    const line = { stepCode: 'F2.1', qtyDelta: 700, checkDone: false };
    const over = applyLines(template, ferizaj(), 'F2', [line], TODAY);
    expect(warnings(over).map((v) => v.code)).toEqual(['CAP']);
    const ok = applyLines(
      template,
      ferizaj(),
      'F2',
      [{ ...line, overrideReason: 'U shtuan profile rezervë' }],
      TODAY,
    );
    expect(ok.violations).toEqual([]);
    expect(ok.overridden).toHaveLength(1);
  });

  it('7.2 closes only when 7.2.4 and 7.2.5 are done for every field', () => {
    const full = ferizaj({
      F2: {
        status: 'ne_pune',
        doneQty: 2052,
        stepQty: {
          'F2.1': 2052,
          'F2.2': 3,
          'F2.3': 3,
          'F2.4': 2,
          'F2.5': 3,
        },
      },
    });
    const blocked = progressOf(full, 'F2');
    expect(blocked.pct).toBe(1);
    expect(blocked.canMarkDone).toBe(false);
    expect(blocked.blockers.join(' ')).toContain('7.2.4');
    const inspected = ferizaj({
      F2: {
        status: 'ne_pune',
        doneQty: 2052,
        stepQty: {
          'F2.1': 2052,
          'F2.2': 3,
          'F2.3': 3,
          'F2.4': 3,
          'F2.5': 3,
        },
      },
    });
    expect(progressOf(inspected, 'F2').canMarkDone).toBe(true);
  });

  it('7.5 closes only when every sub-phase is done', () => {
    expect(progressOf(ferizaj(), 'F5').canMarkDone).toBe(false);
  });
});

describe('fields and strings', () => {
  it('spreads 57 strings on 5 inverters as the demo does', () => {
    expect(spreadStrings(57, 5)).toEqual(demo.stringsPerInverter);
    expect([0, 1, 25, 26].map(fieldLabelAt)).toEqual(['A', 'B', 'Z', 'AA']);
  });

  it('builds 3 fields of 19 strings, 342 panels and 684 U-profiles', () => {
    const roof = ferizajRoof();
    expect(roof.fields.map((f) => f.label)).toEqual(['A', 'B', 'C']);
    for (const f of roof.fields) {
      expect([f.panelsTarget, f.uprofilaTarget]).toEqual([342, 684]);
      expect(roof.strings.filter((s) => s.fieldLabel === f.label)).toHaveLength(
        19,
      );
    }
    const short = (label: string) =>
      roof.strings
        .filter((s) => s.fieldLabel === label)
        .map((s) => stringShort(s.name));
    expect(short('A')[0]).toBe('1.01');
    expect(short('A')[18]).toBe('2.07');
    expect(short('B')[0]).toBe('2.08');
    expect(short('C')[18]).toBe('5.11');
    expect(
      roofQuantities({
        fields: demo.fields,
        stringsPerInverter: demo.stringsPerInverter,
        panelsPerString: demo.panelsPerString,
      }),
    ).toEqual({ panele: 1026, stringje: 57, fusha: 3 });
  });

  it('shares the U-profiles by panels when the fields do not say', () => {
    const roof = roofFromConfig(
      {
        fields: [
          { id: 'A', strings: 10 },
          { id: 'B', strings: 5 },
        ],
        stringsPerInverter: [8, 7],
        panelsPerString: 20,
      },
      601,
    );
    expect(roof.fields.map((f) => f.uprofilaTarget)).toEqual([401, 200]);
    expect(roof.strings).toHaveLength(15);
    expect(roof.strings[8]?.name).toBe('INV2-S01');
  });

  it('labels strings and places', () => {
    expect(stringListLabel(['INV1-S09', 'INV1-S10', 'INV2-S01'])).toBe(
      'INV1-S09, S10, INV2-S01',
    );
    expect(roofPlaceKind('F2', 'F2.1')).toBe('field');
    expect(roofPlaceKind('F2', 'F2.4')).toBe('field');
    expect(roofPlaceKind('F3', 'F3.1')).toBe('strings');
    expect(roofPlaceKind('F4', null)).toBe('strings');
    expect(roofPlaceKind('F4', 'F4.1')).toBe('field');
    expect(roofPlaceKind('F5', 'F5.5')).toBe('strings');
    expect(roofPlaceKind('F5', 'F5.2')).toBe('none');
  });

  it('refuses a field or a string the project does not have', () => {
    expect(
      unknownRoofPlaces(ferizajRoof(), [
        {
          stepCode: 'F2.1',
          qtyDelta: 1,
          checkDone: false,
          fieldLabel: 'D',
          stringLabels: ['INV9-S01'],
        },
      ]),
    ).toHaveLength(2);
  });
});

describe('order rules on the roof (SPEC §5)', () => {
  const line = (stepCode: string | null, qtyDelta: number, extra = {}) => ({
    stepCode,
    qtyDelta,
    checkDone: false,
    ...extra,
  });

  it('+114 U-profila on Fusha C goes to Fusha C', () => {
    const { roof, violations } = applyRoofLines(ferizajRoof(), 'F2', [
      line('F2.1', 114, { fieldLabel: 'C' }),
    ]);
    expect(violations).toEqual([]);
    expect(roof.fields.map((f) => f.uprofilaDone)).toEqual([684, 684, 114]);
  });

  it('a line without a field fills the next open field in order', () => {
    const { roof } = applyRoofLines(ferizajRoof(), 'F2', [line('F2.1', 50)]);
    expect(roof.fields.map((f) => f.uprofilaDone)).toEqual([684, 684, 50]);
  });

  it('7.2: clamps and inspections of a field only after its U-profiles', () => {
    const early = applyRoofLines(ferizajRoof(), 'F2', [
      line('F2.2', 1, { fieldLabel: 'C' }),
    ]);
    expect(early.violations.map((v) => v.code)).toEqual(['ORDER']);
    expect(early.violations[0]?.overridable).toBe(true);
    const ready = applyRoofLines(ferizajRoof(), 'F2', [
      line('F2.4', 1, { fieldLabel: 'B' }),
      line('F2.5', 1, { fieldLabel: 'B' }),
    ]);
    expect(ready.violations).toEqual([]);
    const b = ready.roof.fields.find((f) => f.label === 'B')!;
    expect([b.boltsInspected, b.roofInspected]).toEqual([true, true]);
  });

  it('7.2: an inspection without a field goes to the next ready field', () => {
    const { roof, violations } = applyRoofLines(ferizajRoof(), 'F2', [
      line('F2.4', 1),
    ]);
    expect(violations).toEqual([]);
    expect(roof.fields.map((f) => f.boltsInspected)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('7.3: strings for Fusha B (not inspected) give the order warning', () => {
    const result = applyRoofLines(ferizajRoof(), 'F3', [
      line('F3.1', 4, { fieldLabel: 'B' }),
    ]);
    expect(result.violations).toHaveLength(1);
    expect(result.violations[0]?.code).toBe('ORDER');
    expect(result.violations[0]?.message).toContain('Fusha B');
    // With a reason from the engineer it passes, and is kept for the audit.
    const overridden = applyRoofLines(ferizajRoof(), 'F3', [
      line('F3.1', 4, { fieldLabel: 'B', overrideReason: 'Inspektuar sot' }),
    ]);
    expect(overridden.violations).toEqual([]);
    expect(overridden.overridden).toHaveLength(1);
    expect(overridden.roof.strings.filter((s) => s.dcLaid)).toHaveLength(23);
  });

  it('7.4: panels of a string only after its DC cable', () => {
    const ok = applyRoofLines(ferizajRoof(), 'F4', [
      line(null, 54, {
        fieldLabel: 'A',
        vocLabels: ['INV1-S12', 'INV2-S01', 'INV2-S02'],
      }),
    ]);
    expect(ok.violations).toEqual([]);
    const a = ok.roof.strings.filter((s) => s.fieldLabel === 'A');
    expect(a.reduce((n, s) => n + s.panelsMounted, 0)).toBe(252);
    expect(a.filter((s) => s.vocMeasured)).toHaveLength(14);
    const noCable = applyRoofLines(ferizajRoof(), 'F4', [
      line(null, 18, { stringLabels: ['INV2-S08'] }),
    ]);
    expect(noCable.violations.map((v) => v.code)).toEqual(['ORDER']);
    expect(noCable.violations[0]?.message).toContain('INV2-S08');
  });

  it('7.4: Voc is recorded when the string has all its panels', () => {
    const result = applyRoofLines(ferizajRoof(), 'F4', [
      line(null, 9, {
        stringLabels: ['INV1-S12'],
        vocLabels: ['INV1-S12'],
      }),
    ]);
    expect(result.violations.map((v) => v.code)).toEqual(['ORDER']);
    expect(result.violations[0]?.message).toContain('9 nga 18');
  });

  it('7.5.5: a string is connected only after its Voc', () => {
    const ok = applyRoofLines(ferizajRoof(), 'F5', [line('F5.5', 11)]);
    expect(ok.violations).toEqual([]);
    expect(ok.roof.strings.filter((s) => s.connected)).toHaveLength(11);
    const early = applyRoofLines(ferizajRoof(), 'F5', [
      line('F5.5', 1, { stringLabels: ['INV2-S07'] }),
    ]);
    expect(early.violations.map((v) => v.code)).toEqual(['ORDER']);
  });
});

describe('Leja dhe kyçja', () => {
  it('"hapi 3 nga 7" with K1 and K2 done and K3 in process', () => {
    const steps = blueprint.parallelTrack.steps.map((s, i) => ({
      sort: s.sort,
      status: (i < 2 ? 'kryer' : i === 2 ? 'ne_proces' : 'planifikuar') as
        'kryer' | 'ne_proces' | 'planifikuar',
    }));
    expect(permitCurrentStep(steps)).toBe(3);
    expect(
      permitCurrentStep(steps.map((s) => ({ ...s, status: 'planifikuar' }))),
    ).toBe(1);
    expect(
      permitCurrentStep(steps.map((s) => ({ ...s, status: 'kryer' }))),
    ).toBe(7);
  });
});
