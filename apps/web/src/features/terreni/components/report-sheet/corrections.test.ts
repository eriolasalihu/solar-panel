import { describe, expect, it } from 'vitest';
import type { ReportSheetStep } from '@/features/terreni/shared';
import {
  buildCorrections,
  byUnit,
  pendingOf,
  reportsText,
} from './corrections';

const inverters = { id: 7, qty: 3, units: ['INV-07', 'INV-08', 'INV-09'] };
const metres = { id: 8, qty: 120, units: ['K-2'] };

describe('corrections on a waiting report', () => {
  it('corrects a line counted by unit through its units', () => {
    expect(byUnit(inverters)).toBe(true);
    expect(byUnit(metres)).toBe(false);
    expect(
      buildCorrections(
        [inverters],
        { 7: { qty: 3, units: ['INV-09', 'INV-08'] } },
        ' INV-07 nuk ishte lidhur. ',
      ),
    ).toEqual({
      corrections: [
        {
          lineId: 7,
          qtyAccepted: 2,
          units: ['INV-08', 'INV-09'],
          reason: 'INV-07 nuk ishte lidhur.',
        },
      ],
    });
  });

  it('refuses above the reported, nothing changed, and no reason', () => {
    expect(buildCorrections([metres], { 8: { qty: 121 } }, 'x')).toEqual({
      error: 'Sasia e pranuar duhet të jetë nga 0 deri në 120.',
    });
    expect(buildCorrections([metres], { 8: { qty: -1 } }, 'x')).toHaveProperty(
      'error',
    );
    expect(buildCorrections([metres], {}, 'x')).toEqual({
      error: 'Sasia e pranuar është e njëjtë me të raportuarën.',
    });
    expect(buildCorrections([metres], { 8: { qty: 100 } }, '  ')).toEqual({
      error: 'Shkruaj arsyen e korrigjimit.',
    });
    expect(buildCorrections([metres], { 8: { qty: 0 } }, 'Nuk u bë')).toEqual({
      corrections: [{ lineId: 8, qtyAccepted: 0, reason: 'Nuk u bë' }],
    });
  });

  it('sums a step’s pending correction over its lines', () => {
    const step = {
      lines: [inverters, { id: 9, qty: 1, units: ['INV-10'] }],
    } as ReportSheetStep;
    expect(pendingOf(step, {})).toBeNull();
    expect(
      pendingOf(step, {
        7: {
          lineId: 7,
          qtyAccepted: 2,
          units: ['INV-08', 'INV-09'],
          reason: 'r',
        },
      }),
    ).toEqual({
      accepted: 3,
      reason: 'r',
      units: ['INV-08', 'INV-09', 'INV-10'],
    });
  });

  it('names the reports', () => {
    expect(reportsText([27])).toBe('te raporti nr. 27');
    expect(reportsText([27, 20])).toBe('te raportet nr. 20 dhe 27');
    expect(reportsText([3, 1, 2])).toBe('te raportet nr. 1, 2 dhe 3');
  });
});
