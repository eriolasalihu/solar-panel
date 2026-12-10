import {
  deadlineImpact,
  fazaStatus,
  schedule,
  needDue,
  needStateOfPhase,
  needTiming,
  subtractWorkdays,
  type FazaStatusInput,
} from './terreni-fazat';

// Fazat dhe përgjegjësit: the statuses of blueprint §5, worked out from
// the phase, its dates and its needs. 2026-12-14 is a Monday.
const MON_SAT = [1, 2, 3, 4, 5, 6];
const base: FazaStatusInput = {
  phaseStatus: 'planifikuar',
  planStart: '2026-12-14',
  planEnd: '2027-01-08',
  needs: [],
  dependenciesDone: true,
  today: '2026-12-01',
  workdays: MON_SAT,
};
const need = (
  state: 'MUNGON' | 'NE_PROCES' | 'GATI',
  expectedDate: string | null = null,
) => ({
  state,
  dueDate: null,
  expectedDate,
});

describe('Fazat: needs and phase status', () => {
  it('a need is due 2 working days before the start (Sunday skipped)', () => {
    expect(subtractWorkdays('2026-12-14', 2, MON_SAT)).toBe('2026-12-11');
    expect(needDue({ dueDate: null }, '2026-12-14', MON_SAT)).toBe(
      '2026-12-11',
    );
    expect(needDue({ dueDate: '2026-12-05' }, '2026-12-14', MON_SAT)).toBe(
      '2026-12-05',
    );
  });

  it('a need expected after its date but before the start is late (vonon)', () => {
    expect(
      needTiming(
        need('NE_PROCES', '2026-12-12'),
        '2026-12-14',
        '2026-12-01',
        MON_SAT,
      ),
    ).toBe('vonon');
    expect(
      fazaStatus({ ...base, needs: [need('NE_PROCES', '2026-12-12')] }),
    ).toBe('nevoje_vonon');
  });

  it('a need past its date with no arrival before the start puts the start at risk', () => {
    expect(
      fazaStatus({ ...base, today: '2026-12-12', needs: [need('MUNGON')] }),
    ).toBe('rrezikon');
    expect(fazaStatus({ ...base, needs: [need('MUNGON', '2026-12-15')] })).toBe(
      'rrezikon',
    );
  });

  it('start day with a missing need or an earlier phase open is blocked', () => {
    expect(
      fazaStatus({ ...base, today: '2026-12-14', needs: [need('MUNGON')] }),
    ).toBe('e_bllokuar');
    expect(
      fazaStatus({ ...base, today: '2026-12-14', dependenciesDone: false }),
    ).toBe('e_bllokuar');
  });

  it('all needs ready within 7 working days of the start: ready to start', () => {
    expect(
      fazaStatus({ ...base, today: '2026-12-07', needs: [need('GATI')] }),
    ).toBe('gati');
    expect(
      fazaStatus({ ...base, today: '2026-12-01', needs: [need('GATI')] }),
    ).toBe('pa_filluar');
  });

  it('a phase in work past its deadline is late; done and switched off win', () => {
    expect(
      fazaStatus({ ...base, phaseStatus: 'ne_pune', today: '2026-12-20' }),
    ).toBe('ne_pune');
    expect(
      fazaStatus({ ...base, phaseStatus: 'ne_pune', today: '2027-01-09' }),
    ).toBe('me_vonese');
    expect(
      fazaStatus({ ...base, phaseStatus: 'kryer', today: '2027-02-01' }),
    ).toBe('kryer');
    expect(
      fazaStatus({
        ...base,
        phaseStatus: 'nuk_aplikohet',
        needs: [need('MUNGON')],
      }),
    ).toBe('nuk_aplikohet');
  });

  it('a phase without dates waits; a need before its date is on time', () => {
    expect(
      needTiming(need('MUNGON'), '2026-12-14', '2026-12-01', MON_SAT),
    ).toBe('ne_kohe');
    expect(fazaStatus({ ...base, planStart: null, planEnd: null })).toBe(
      'pa_filluar',
    );
    expect(needTiming(need('MUNGON'), null, '2026-12-01', MON_SAT)).toBe(
      'ne_kohe',
    );
  });

  it('a need on another phase follows that phase', () => {
    expect(needStateOfPhase('kryer')).toBe('GATI');
    expect(needStateOfPhase('nuk_aplikohet')).toBe('GATI');
    expect(needStateOfPhase('ne_pune')).toBe('NE_PROCES');
    expect(needStateOfPhase('planifikuar')).toBe('MUNGON');
  });

  it('the plan is dated forward from the start: after its dependencies, by its usual length', () => {
    const dates = schedule(
      [
        { code: 'P1', dependsOn: [], days: 5, applicable: true },
        { code: 'P2', dependsOn: ['P1'], days: 3, applicable: true },
        { code: 'X', dependsOn: ['P2'], days: 2, applicable: false },
        { code: 'P3', dependsOn: ['P2', 'X'], days: 1, applicable: true },
      ],
      '2026-12-06', // a Sunday: the plan starts on Monday
      MON_SAT,
    );
    expect(dates.P1).toEqual({ start: '2026-12-07', end: '2026-12-11' });
    expect(dates.P2).toEqual({ start: '2026-12-12', end: '2026-12-15' });
    expect(dates.X).toBeUndefined();
    expect(dates.P3).toEqual({ start: '2026-12-16', end: '2026-12-16' });
  });

  it('a new deadline moves the phases that depend on it, not the done or unrelated ones', () => {
    const ph = (
      code: string,
      dependsOn: string[],
      s: string,
      e: string,
      done = false,
      started = false,
    ) => ({
      code,
      nr: code,
      title: code,
      dependsOn,
      planStart: s,
      planEnd: e,
      done,
      started,
    });
    const moved = deadlineImpact(
      [
        ph('F3', [], '2026-11-16', '2026-12-18', false, true),
        ph('F4', ['F3'], '2026-11-23', '2027-01-08', false, true),
        ph('F10', ['F4'], '2027-01-11', '2027-01-22'),
        ph('F6', [], '2026-12-07', '2026-12-18'),
        ph('F1', ['F3'], '2026-10-05', '2026-10-12', true),
      ],
      'F3',
      '2026-12-23',
    );
    expect(moved.map((m) => m.code)).toEqual(['F4', 'F10']);
    expect(moved[0]).toMatchObject({
      newStart: '2026-11-23',
      newEnd: '2027-01-13',
    });
    expect(moved[1]).toMatchObject({
      newStart: '2027-01-16',
      newEnd: '2027-01-27',
    });
  });
});
