import { kosovoDaysAgo, startOfKosovoDay } from './kosovo-time';

describe('startOfKosovoDay', () => {
  it('summer (UTC+2): 00:30 Kosovo is still that day', () => {
    // 2026-07-14 22:30 UTC = 2026-07-15 00:30 in Kosovo.
    expect(
      startOfKosovoDay(new Date('2026-07-14T22:30:00Z')).toISOString(),
    ).toBe('2026-07-14T22:00:00.000Z');
  });

  it('winter (UTC+1)', () => {
    expect(
      startOfKosovoDay(new Date('2026-12-01T10:00:00Z')).toISOString(),
    ).toBe('2026-11-30T23:00:00.000Z');
  });

  it('the day the clocks go back', () => {
    // 2026-10-25: CEST until 03:00, so midnight is 22:00 UTC the day before.
    expect(
      startOfKosovoDay(new Date('2026-10-25T12:00:00Z')).toISOString(),
    ).toBe('2026-10-24T22:00:00.000Z');
  });
});

describe('kosovoDaysAgo', () => {
  it('a week back across the clock change', () => {
    expect(
      kosovoDaysAgo(7, new Date('2026-10-28T12:00:00Z')).toISOString(),
    ).toBe('2026-10-20T22:00:00.000Z');
  });
});
