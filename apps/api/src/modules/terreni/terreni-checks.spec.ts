import { computeChecks, queueGroup, type CheckInput } from './terreni-checks';
import type { AutoCheck } from './shared/terreni-types';

/** The canvas report: AC + DC on INV-07…09, sent 15:42 on 24 Nov. */
const base = (): CheckInput => ({
  reportDate: '2026-11-24',
  sentDay: '2026-11-24',
  sentTime: '15:42',
  deadline: '17:00',
  isNoWork: false,
  note: 'U lidhën kabllot.',
  lines: [
    {
      id: 1,
      stepCode: 'F10.1',
      qty: 3,
      checkDone: false,
      units: ['INV-07', 'INV-08', 'INV-09'],
    },
    {
      id: 2,
      stepCode: 'F10.2',
      qty: 3,
      checkDone: false,
      units: ['INV-07', 'INV-08', 'INV-09'],
    },
  ],
  steps: {
    'F10.1': { nr: '8.10.1', unitWord: 'inverterë', unitKind: 'inverter' },
    'F10.2': { nr: '8.10.2', unitWord: 'inverterë', unitKind: 'inverter' },
  },
  photos: [
    { stepCode: 'F10.1', takenDay: '2026-11-24' },
    { stepCode: 'F10.2', takenDay: '2026-11-24' },
  ],
  violations: [],
  overridden: [],
  accepted: [],
  recent: [],
  previous: null,
});

const by = (checks: AutoCheck[], code: AutoCheck['code']) =>
  checks.find((c) => c.code === code)!;

describe('Terreni automatic checks (SPEC §5.1)', () => {
  it('gives six checks in order, all ok on a clean report', () => {
    const checks = computeChecks(base());
    expect(checks.map((c) => c.code)).toEqual([
      'vendi',
      'sasia',
      'radha',
      'fotot',
      'ritmi',
      'koha',
    ]);
    expect(checks.every((c) => c.level === 'ok')).toBe(true);
    expect(by(checks, 'koha').message).toBe(
      'Dërguar 15:42, para afatit 17:00.',
    );
    expect(by(checks, 'fotot').message).toBe(
      '2 foto, kërkohen 2. Të gjitha nga dita e punës.',
    );
  });

  it('sasia / radha block on the engine’s cap and order, warn once overridden', () => {
    const input = base();
    input.violations = [
      {
        code: 'CAP',
        message: '8.10.1: 14 inverterë e kalon objektivin 13 inverterë.',
        stepCode: 'F10.1',
        overridable: true,
      },
      {
        code: 'ORDER',
        message: '8.10.2 del para 8.10.1.',
        stepCode: 'F10.2',
        overridable: true,
      },
    ];
    const checks = computeChecks(input);
    expect(by(checks, 'sasia')).toMatchObject({ level: 'block' });
    expect(by(checks, 'sasia').message).toContain('Sasia kalon objektivin');
    expect(by(checks, 'radha')).toMatchObject({
      level: 'block',
      message: '8.10.2 del para 8.10.1.',
    });
    const passed = computeChecks({
      ...base(),
      overridden: [
        { violation: input.violations[0]!, reason: 'U shtua një inverter' },
      ],
    });
    expect(by(passed, 'sasia').level).toBe('warn');
    expect(by(passed, 'sasia').message).toContain('U shtua një inverter');
  });

  it('vendi names the unit and its report, and proposes the line without it', () => {
    const input = base();
    input.accepted = [
      { reportNo: 27, stepCode: 'F10.2', units: ['INV-07'] },
      // Same unit on the other sub-phase: not a repeat for 8.10.2's AC.
      { reportNo: 20, stepCode: 'F10.1', units: ['INV-01'] },
    ];
    const v = by(computeChecks(input), 'vendi');
    expect(v.level).toBe('warn');
    expect(v.message).toBe(
      'INV-07 (8.10.2) është pranuar më parë te raporti nr. 27.',
    );
    expect(v.detail).toMatchObject({
      repeated: [{ stepCode: 'F10.2', units: ['INV-07'], reportNos: [27] }],
      proposals: [
        {
          lineId: 2,
          qtyAccepted: 2,
          units: ['INV-08', 'INV-09'],
          reason: 'INV-07 ishte pranuar më parë te raporti nr. 27.',
        },
      ],
    });
  });

  it('vendi proposes nothing when a line is not counted one per unit', () => {
    const input = base();
    input.lines = [
      { id: 5, stepCode: 'F4', qty: 52, checkDone: false, units: ['A7'] },
    ];
    input.steps = { F4: { nr: '8.4', unitWord: 'panele', unitKind: 'table' } };
    input.accepted = [{ reportNo: 3, stepCode: 'F4', units: ['A7'] }];
    const v = by(computeChecks(input), 'vendi');
    expect(v.level).toBe('warn');
    expect((v.detail as { proposals: unknown[] }).proposals).toEqual([]);
  });

  it('fotot: a quantity sub-phase without a photo, a photo of another day', () => {
    const missing = computeChecks({
      ...base(),
      photos: [{ stepCode: 'F10.1', takenDay: '2026-11-24' }],
    });
    expect(by(missing, 'fotot')).toMatchObject({
      level: 'warn',
      message: 'Mungon fotoja për 8.10.2.',
    });
    const old = computeChecks({
      ...base(),
      photos: [
        { stepCode: 'F10.1', takenDay: '2026-11-24' },
        { stepCode: 'F10.2', takenDay: '2026-11-21' },
      ],
    });
    expect(by(old, 'fotot')).toMatchObject({
      level: 'warn',
      message: 'Fotoja nuk është bërë në ditën e punës.',
    });
    // Photos from before v2 name no sub-phase: counted against the total.
    const unnamed = computeChecks({
      ...base(),
      photos: [{ stepCode: null, takenDay: null }],
    });
    expect(by(unnamed, 'fotot').message).toBe('Mungon fotoja për 8.10.2.');
  });

  it('ritmi: above twice the 7-day average, and a copy of the previous report', () => {
    const input = base();
    input.recent = [
      { date: '2026-11-20', stepCode: 'F10.1', qty: 1 },
      { date: '2026-11-21', stepCode: 'F10.1', qty: 1 },
      // outside the window (8 days before) and the day itself: not counted.
      { date: '2026-11-16', stepCode: 'F10.1', qty: 9 },
      { date: '2026-11-24', stepCode: 'F10.1', qty: 9 },
    ];
    expect(by(computeChecks(input), 'ritmi')).toMatchObject({
      level: 'warn',
      message: '8.10.1: sasia është 3× mesatarja e 7 ditëve.',
    });
    input.recent = [{ date: '2026-11-23', stepCode: 'F10.1', qty: 2 }];
    expect(by(computeChecks(input), 'ritmi')).toMatchObject({
      level: 'ok',
      message: '3 inverterë në ditë, mesatarja deri tani 2.',
    });
    const copy = computeChecks({
      ...base(),
      previous: {
        reportNo: 26,
        note: 'U lidhën kabllot. ',
        lines: [
          { stepCode: 'F10.2', qty: 3, units: ['INV-09', 'INV-08', 'INV-07'] },
          { stepCode: 'F10.1', qty: 3, units: ['INV-07', 'INV-08', 'INV-09'] },
        ],
      },
    });
    expect(by(copy, 'ritmi')).toMatchObject({
      level: 'warn',
      message: 'I njëjtë me raportin nr. 26.',
    });
    // Same numbers, another note: not a copy.
    const other = computeChecks({
      ...base(),
      previous: {
        reportNo: 26,
        note: 'Tjetër.',
        lines: [
          { stepCode: 'F10.1', qty: 3, units: ['INV-07', 'INV-08', 'INV-09'] },
          { stepCode: 'F10.2', qty: 3, units: ['INV-07', 'INV-08', 'INV-09'] },
        ],
      },
    });
    expect(by(other, 'ritmi').level).toBe('ok');
  });

  it('koha: after the deadline, and for an earlier day', () => {
    expect(
      by(computeChecks({ ...base(), sentTime: '18:30' }), 'koha'),
    ).toMatchObject({
      level: 'warn',
      message: 'Dërguar pas afatit 17:00 (18:30).',
    });
    expect(
      by(computeChecks({ ...base(), sentTime: '17:00' }), 'koha').level,
    ).toBe('ok');
    expect(
      by(
        computeChecks({ ...base(), sentDay: '2026-11-25', sentTime: '08:10' }),
        'koha',
      ),
    ).toMatchObject({
      level: 'warn',
      message: 'Për ditën 24 nën, dërguar 25 nën 08:10.',
    });
  });

  it('a day without work only checks the time', () => {
    const checks = computeChecks({
      ...base(),
      isNoWork: true,
      lines: [],
      photos: [],
      sentTime: '18:00',
    });
    expect(checks.filter((c) => c.level !== 'ok').map((c) => c.code)).toEqual([
      'koha',
    ]);
  });
});

describe('Terreni review queue groups (SPEC §5.3)', () => {
  const ok = computeChecks(base());
  const withLevel = (
    code: AutoCheck['code'],
    level: AutoCheck['level'],
    message: string = code,
  ) => ok.map((c) => (c.code === code ? { ...c, level, message } : c));

  it('puts a problem that stops work first, whatever the checks', () => {
    expect(
      queueGroup({ problemLevel: 'blocking', isNoWork: false, checks: ok }),
    ).toMatchObject({ group: 'ndalon', reason: 'Problem që ndalon punën' });
  });

  it('a check at block or warn: to look at, with why', () => {
    expect(
      queueGroup({
        problemLevel: 'note',
        isNoWork: false,
        checks: withLevel('vendi', 'warn'),
      }),
    ).toMatchObject({ group: 'shiko', reason: "1 pikë për t'u parë" });
    expect(
      queueGroup({
        problemLevel: 'none',
        isNoWork: false,
        checks: withLevel('koha', 'warn', 'Dërguar pas afatit 17:00 (18:30).'),
      }),
    ).toMatchObject({ group: 'shiko', reason: 'Dërguar pas afatit 17:00' });
    expect(
      queueGroup({
        problemLevel: 'none',
        isNoWork: false,
        checks: withLevel(
          'koha',
          'warn',
          'Për ditën 24 nën, dërguar 25 nën 08:10.',
        ),
      }).reason,
    ).toBe('Dërguar për një ditë të kaluar');
    expect(
      queueGroup({
        problemLevel: 'none',
        isNoWork: false,
        checks: withLevel('sasia', 'block'),
      }),
    ).toMatchObject({ group: 'shiko', reason: '1 pikë ndalon miratimin' });
  });

  it('the rest: ready, a day without work, a report from before v2', () => {
    expect(
      queueGroup({ problemLevel: 'none', isNoWork: false, checks: ok }),
    ).toEqual({
      group: 'gati',
      reason: 'Të 6 kontrollet në rregull',
      tone: 'good',
    });
    expect(
      queueGroup({ problemLevel: 'none', isNoWork: true, checks: ok }).reason,
    ).toBe('Ditë pa punë');
    expect(
      queueGroup({ problemLevel: 'none', isNoWork: false, checks: null }),
    ).toEqual({
      group: 'gati',
      reason: 'Pa kontroll automatik',
      tone: 'none',
    });
    expect(
      queueGroup({ problemLevel: 'none', isNoWork: false, checks: [] }).reason,
    ).toBe('Pa kontroll automatik');
  });
});
