import { describe, expect, it } from 'vitest';
import { Q } from '../shared/ofertat-exact';
import { stockPill, worstPill } from '../shared/ofertat-offer';
import { centsFromText, decFromText } from './offerText';

describe('Ofertat · typed money and numbers', () => {
  it('reads a price as typed on the page', () => {
    expect(centsFromText('442,200')).toBe(44_220_000);
    expect(centsFromText('442200.5')).toBe(44_220_050);
    expect(centsFromText('€ 442.200,50')).toBe(44_220_050);
    expect(centsFromText('69.60')).toBe(6960);
    expect(centsFromText('')).toBeNull();
    expect(centsFromText('abc')).toBeNull();
    expect(centsFromText('1.234')).toBeNull();
  });

  it('reads a quantity with a comma or a point', () => {
    expect(decFromText('2,5')).toBe('2.5');
    expect(decFromText('12')).toBe('12');
    expect(decFromText('-1')).toBeNull();
  });
});

describe('Ofertat · stock text (6.8)', () => {
  const stock = { free: 1240, arriving: 146, nextArrival: '2026-12-12' };
  it('splits in stock, from a shipment and to order', () => {
    const p = stockPill(
      { productId: 1, leadTimeWeeks: null },
      Q.of(1386),
      stock,
    );
    expect(p.text).toBe('1,240 në stok · 146 nga dërgesa 12 Dhj');
    expect(p.short).toBe('Pjesë nga dërgesa 12 Dhj');
    const order = stockPill(
      { productId: 1, leadTimeWeeks: null },
      Q.of(1686),
      stock,
    );
    expect(order.text).toBe(
      '1,240 në stok · 146 nga dërgesa 12 Dhj · mungojnë 300 · porosi e re',
    );
    expect(order.tone).toBe('order');
    expect(
      stockPill({ productId: 1, leadTimeWeeks: null }, Q.of(10), stock).short,
    ).toBe('Në stok');
  });

  it('services and lines bought per project', () => {
    expect(
      stockPill({ productId: null, leadTimeWeeks: null }, Q.ONE, null).short,
    ).toBe('Shërbim');
    expect(
      stockPill({ productId: null, leadTimeWeeks: 3 }, Q.ONE, null).short,
    ).toBe('Porositet · 3 javë');
  });

  it('the group shows its worst line', () => {
    const ok = stockPill({ productId: 1, leadTimeWeeks: null }, Q.of(1), stock);
    const order = stockPill(
      { productId: 1, leadTimeWeeks: null },
      Q.of(5000),
      stock,
    );
    expect(worstPill([ok, order])?.tone).toBe('order');
    expect(worstPill([])).toBeNull();
  });
});
