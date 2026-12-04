import {
  checkRequest,
  formatEuro,
  formatWeight,
  loadOf,
  palletsOf,
  piecesOf,
  proposedDates,
  runsOutDay,
  workingDaysAfter,
  proposeVehicle,
  rankVehicles,
  workingDaysBefore,
} from './transporti-load';

// The blueprint's demo pallet: 36 panels, about 1,17 t (§11).
const PANEL = {
  piecesPerPallet: 36,
  palletWeightKg: 1170,
  palletStackable: false,
};
const UNKNOWN = {
  piecesPerPallet: null,
  palletWeightKg: null,
  palletStackable: null,
};

describe('Transporti load', () => {
  it('counts panels and tons from pallets (the blueprint’s TR-044)', () => {
    expect(piecesOf(10, PANEL)).toBe(360);
    const load = loadOf([{ pallets: 10, quantity: 360, packing: PANEL }]);
    expect(load).toEqual({
      pallets: 10,
      places: 10,
      kg: 11_700,
      incomplete: false,
    });
    expect(formatWeight(load.kg)).toBe('11,7 t');
    expect(formatWeight(850)).toBe('850 kg');
  });

  it('rounds pieces up to whole pallets', () => {
    expect(palletsOf(37, PANEL)).toBe(2);
    expect(palletsOf(5, UNKNOWN)).toBeNull();
  });

  it('lets two stackable pallets share one place on the floor', () => {
    const load = loadOf([
      {
        pallets: 5,
        quantity: 0,
        packing: { ...PANEL, palletStackable: true },
      },
    ]);
    expect(load.places).toBe(3);
  });

  it('says the load is a minimum when a packing is unknown', () => {
    const load = loadOf([
      { pallets: null, quantity: 4, packing: UNKNOWN },
      { pallets: 1, quantity: 36, packing: PANEL },
    ]);
    expect(load).toMatchObject({ pallets: 1, incomplete: true });
  });

  it('proposes the smallest vehicle that fits', () => {
    const small = loadOf([{ pallets: 1, quantity: 36, packing: PANEL }]);
    expect(proposeVehicle(small, null, null)).toMatchObject({
      kind: 'FURGON',
      count: 1,
    });
    const ten = loadOf([{ pallets: 10, quantity: 360, packing: PANEL }]);
    expect(proposeVehicle(ten, null, 'VINC')).toMatchObject({
      kind: 'TRAILER',
      count: 1,
      crane: false,
    });
  });

  it('never proposes a bigger truck than the site lets in', () => {
    const ten = loadOf([{ pallets: 10, quantity: 360, packing: PANEL }]);
    expect(proposeVehicle(ten, 'KAMION', 'KAMION_ME_VINC')).toEqual({
      kind: 'KAMION',
      label: 'Kamion',
      count: 2,
      crane: true,
    });
  });
});

describe('Transporti request checks', () => {
  const base = {
    neededBy: '2026-12-10',
    today: '2026-12-03',
    site: { maxPalletsOnSite: null },
  };
  const line = {
    productName: 'Panel 580 W',
    pallets: 10,
    quantity: 360,
    packing: PANEL,
    stillNeeded: 360,
    free: 400,
  };

  it('passes a request the site and the stock can take', () => {
    expect(checkRequest({ ...base, lines: [line] })).toEqual([]);
  });

  it('refuses without the site profile, a past date or free stock', () => {
    const keys = checkRequest({
      ...base,
      site: null,
      neededBy: '2026-12-01',
      lines: [{ ...line, free: 100 }],
    })
      .filter((w) => w.blocks)
      .map((w) => w.key);
    expect(keys.sort()).toEqual(['NOT_ENOUGH_FREE', 'NO_SITE', 'TOO_LATE']);
  });

  it('only warns for more than the project needs or too much on site', () => {
    const warnings = checkRequest({
      ...base,
      site: { maxPalletsOnSite: 8 },
      lines: [{ ...line, stillNeeded: 200 }],
    });
    expect(warnings.map((w) => [w.key, w.blocks])).toEqual([
      ['MORE_THAN_NEEDED', false],
      ['TOO_MUCH_ON_SITE', false],
    ]);
  });

  it('counts the pallets already on site against the limit', () => {
    const site = { maxPalletsOnSite: 12 };
    expect(checkRequest({ ...base, site, lines: [line] })).toEqual([]);
    const [w] = checkRequest({
      ...base,
      site,
      palletsOnSite: 4,
      lines: [line],
    });
    expect(w).toMatchObject({ key: 'TOO_MUCH_ON_SITE', blocks: false });
    expect(w!.text).toContain('aty janë rreth 4');
  });

  it('warns when the material waits on site more than ten working days', () => {
    const keys = (onSite: number) =>
      checkRequest({
        ...base,
        lines: [{ ...line, onSite, perDay: 36 }],
      }).map((w) => w.key);
    expect(keys(0)).toEqual([]); // 360 / 36 = 10 days
    expect(keys(36)).toEqual(['TOO_EARLY']); // 11 days
  });

  it('warns when the material arrives after the phase runs out', () => {
    const phase = { nr: '7.4', runsOut: '2026-12-08', product: 'Panelet' };
    const [w] = checkRequest({ ...base, phase, lines: [line] });
    expect(w).toMatchObject({ key: 'PHASE_STOPS', blocks: false });
    expect(w!.text).toContain('faza 7.4 mbetet pa panelet');
    expect(
      checkRequest({ ...base, neededBy: '2026-12-08', phase, lines: [line] }),
    ).toEqual([]);
  });
});

describe('rankVehicles (rule 2, the Plani board)', () => {
  const van = {
    id: 1,
    name: 'Furgoni i ACE-s',
    carrier: null,
    size: 'FURGON' as const,
    maxKg: 1_200,
    palletPlaces: 2,
    hasCrane: false,
    priceCents: null,
  };
  const trailer = {
    id: 2,
    name: 'rimorkio 13,6 m',
    carrier: 'Transportuesi A',
    size: 'TRAILER' as const,
    maxKg: 24_000,
    palletPlaces: 20,
    hasCrane: false,
    priceCents: 16_000,
  };
  const crane = {
    id: 3,
    name: 'kamion me vinç',
    carrier: 'Transportuesi B',
    size: 'KAMION' as const,
    maxKg: 12_000,
    palletPlaces: 10,
    hasCrane: true,
    priceCents: 24_000,
  };
  const load = { pallets: 10, places: 10, kg: 11_700, incomplete: false };

  it('proposes the smallest that carries the load, no crane truck when the site lifts, as drawn', () => {
    const ranked = rankVehicles(load, [trailer, crane, van], 'TRAILER', 'VINC');
    expect(ranked.map((r) => [r.vehicle.id, r.fit])).toEqual([
      [1, 'NUK_MJAFTON'],
      [3, 'MJAFTON'],
      [2, 'PROPOZIM'],
    ]);
    expect(ranked[0]!.why).toBe('Ngarkesa është 11,7 t.');
  });

  it('never bigger than the site lets in, and a crane where the site has none', () => {
    const noTrailer = rankVehicles(load, [trailer, crane], 'KAMION', 'PIRUN');
    expect(noTrailer.find((r) => r.vehicle.id === 2)!.fit).toBe('NUK_HYN');
    const needsCrane = rankVehicles(
      load,
      [trailer, crane],
      'TRAILER',
      'KAMION_ME_VINC',
    );
    expect(needsCrane.map((r) => [r.vehicle.id, r.fit])).toEqual([
      [3, 'PROPOZIM'],
      [2, 'PA_VINC'],
    ]);
  });
});

describe('proposedDates (rule 5)', () => {
  it('two working days before the phase, and its first day', () => {
    // Monday 30 Nov 2026: two working days before is Thursday 26.
    expect(workingDaysBefore('2026-11-30', 2)).toBe('2026-11-26');
    expect(proposedDates('2026-11-30', '2026-11-20')).toEqual([
      '2026-11-26',
      '2026-11-30',
    ]);
  });

  it('never a past day', () => {
    expect(proposedDates('2026-11-30', '2026-11-27')).toEqual(['2026-11-30']);
    // Already out: the next working day (Tuesday 1 Dec → Wednesday 2).
    expect(proposedDates('2026-11-30', '2026-12-01')).toEqual(['2026-12-02']);
  });
});

describe('runsOutDay (rule 5: when the phase runs out)', () => {
  it('a running phase: what is left lasts floor(left / perDay) working days', () => {
    // Thursday 3 Dec, 360 panels left at 72 a day: 5 working days → Thu 10.
    expect(
      runsOutDay({
        start: '2026-11-30',
        today: '2026-12-03',
        left: 360,
        perDay: 72,
      }),
    ).toBe('2026-12-10');
    expect(workingDaysAfter('2026-12-05', 0)).toBe('2026-12-07');
  });

  it('a phase not started yet, nothing on site: its first day', () => {
    expect(
      runsOutDay({
        start: '2026-12-14',
        today: '2026-12-03',
        left: 0,
        perDay: 72,
      }),
    ).toBe('2026-12-14');
  });

  it('no pace known: the start, or nothing once it has started', () => {
    expect(
      runsOutDay({
        start: '2026-12-14',
        today: '2026-12-03',
        left: 10,
        perDay: null,
      }),
    ).toBe('2026-12-14');
    expect(
      runsOutDay({
        start: '2026-11-30',
        today: '2026-12-03',
        left: 10,
        perDay: null,
      }),
    ).toBeNull();
  });
});

describe('formatEuro', () => {
  it('whole euros with a dot for thousands', () => {
    expect(formatEuro(16_000)).toBe('€160');
    expect(formatEuro(118_000)).toBe('€1.180');
    expect(formatEuro(-2_000)).toBe('−€20');
  });
});
