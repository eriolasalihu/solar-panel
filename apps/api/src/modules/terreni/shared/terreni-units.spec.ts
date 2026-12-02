import {
  acceptedUnits,
  inverterLabels,
  lineUnits,
  unitDisplay,
  unitSetFor,
  unitShort,
  type UnitContext,
} from './terreni-units';

const ground: UnitContext = {
  templateCode: 'toke-v1',
  quantities: {
    invertere: 13,
    senzore: 3,
    tabela: 4,
    panele: 208,
    kanale: 120,
  },
  tables: ['A1', 'A2', 'A3', 'A4'],
  segments: 3,
  fields: [],
  strings: [],
};
const roof: UnitContext = {
  templateCode: 'kulm-v1',
  quantities: {},
  tables: [],
  segments: 0,
  fields: ['A', 'B'],
  strings: ['INV1-S01', 'INV1-S02', 'INV2-S01'],
};

describe('Terreni units (Raporti v2)', () => {
  it('numbers ground inverters and sensors from the project quantities', () => {
    const inv = unitSetFor(ground, {
      phaseCode: 'F10',
      stepCode: 'F10.1',
      kind: 'unit',
      unitQuantityKey: 'invertere',
    });
    expect(inv?.kind).toBe('inverter');
    expect(inv?.labels).toHaveLength(13);
    expect(inv?.labels.slice(0, 2)).toEqual(['INV-01', 'INV-02']);
    expect(inv?.labels[12]).toBe('INV-13');
    expect(
      unitSetFor(ground, {
        phaseCode: 'F8',
        stepCode: null,
        kind: 'unit',
        unitQuantityKey: 'senzore',
      })?.labels,
    ).toEqual(['S-01', 'S-02', 'S-03']);
  });

  it('uses the Harta tables, the trench segments, and nothing for pila or a check', () => {
    const tables = (stepCode: string | null, key: string, phaseCode = 'F3') =>
      unitSetFor(ground, {
        phaseCode,
        stepCode,
        kind: 'unit',
        unitQuantityKey: key,
      });
    expect(tables('F3.2', 'tabela')?.labels).toEqual(['A1', 'A2', 'A3', 'A4']);
    expect(tables(null, 'panele', 'F4')?.kind).toBe('table');
    expect(tables('F3.1', 'pila')).toBeNull();
    expect(tables('F7.1', 'kanale', 'F7')?.labels).toEqual(['0', '1', '2']);
    expect(tables(null, 'rrethoja', 'F2')).toBeNull();
    expect(
      unitSetFor(ground, {
        phaseCode: 'F10',
        stepCode: 'F10.3',
        kind: 'check',
        unitQuantityKey: null,
      }),
    ).toBeNull();
  });

  it('gives no units when the quantity is missing (the form keeps a number)', () => {
    expect(
      unitSetFor(
        { ...ground, quantities: {} },
        {
          phaseCode: 'F10',
          stepCode: 'F10.1',
          kind: 'unit',
          unitQuantityKey: 'invertere',
        },
      ),
    ).toBeNull();
  });

  it("uses fields, strings and the strings' inverters on a roof", () => {
    const at = (
      phaseCode: string,
      stepCode: string | null,
      key: string | null = null,
    ) =>
      unitSetFor(roof, {
        phaseCode,
        stepCode,
        kind: 'unit',
        unitQuantityKey: key,
      });
    expect(at('F2', 'F2.1')?.labels).toEqual(['A', 'B']);
    expect(at('F4', 'F4.1')?.kind).toBe('field');
    expect(at('F3', 'F3.1')?.kind).toBe('string');
    expect(at('F4', null)?.labels).toEqual([
      'INV1-S01',
      'INV1-S02',
      'INV2-S01',
    ]);
    expect(at('F5', 'F5.5')?.kind).toBe('string');
    expect(at('F5', 'F5.2', 'invertere')?.labels).toEqual(['INV1', 'INV2']);
  });

  it('writes units for the screen', () => {
    expect(unitShort('inverter', 'INV-07')).toBe('07');
    expect(unitShort('segment', '3')).toBe('4');
    expect(unitShort('string', 'INV1-S03')).toBe('S03');
    expect(unitDisplay('segment', '0')).toBe('Seg. 1');
    expect(unitDisplay('table', 'B7')).toBe('B7');
    expect(inverterLabels(0)).toEqual([]);
  });

  it('reads the place of old lines, new column first', () => {
    expect(lineUnits({ unitLabels: ['INV-07'], tableLabel: 'A1' })).toEqual([
      'INV-07',
    ]);
    expect(lineUnits({ tableLabel: 'B7' })).toEqual(['B7']);
    expect(lineUnits({ segmentIndex: 0 })).toEqual(['0']);
    expect(lineUnits({ stringLabels: ['INV1-S03'], fieldLabel: 'A' })).toEqual([
      'INV1-S03',
    ]);
    expect(lineUnits({ fieldLabel: 'A' })).toEqual(['A']);
    expect(lineUnits({})).toEqual([]);
  });

  it('reads the accepted units of a corrected line', () => {
    const line = { unitLabels: ['INV-07', 'INV-08', 'INV-09'] };
    expect(acceptedUnits(line)).toEqual(['INV-07', 'INV-08', 'INV-09']);
    expect(acceptedUnits({ ...line, qtyAccepted: null })).toHaveLength(3);
    expect(
      acceptedUnits({
        ...line,
        qtyAccepted: 2,
        acceptedUnitLabels: ['INV-08', 'INV-09'],
      }),
    ).toEqual(['INV-08', 'INV-09']);
    expect(acceptedUnits({ ...line, qtyAccepted: 0 })).toEqual([]);
  });
});
