import { describe, expect, it } from 'vitest';
import {
  avatarLetters,
  formatDayTime,
  formatWaited,
  formatWorkDay,
  isoWeek,
  dayOfInstant,
  formatDay,
  formatDayYear,
  formatLastReport,
  formatMonthLong,
  formatOf,
  formatPct,
  formatQty,
  formatRate,
  formatSpan,
  formatTime,
  relativeDays,
} from './format';

describe('formatQty', () => {
  it('groups thousands with a dot', () => {
    expect(formatQty(2080)).toBe('2.080');
    expect(formatQty(850)).toBe('850');
    expect(formatQty(4104)).toBe('4.104');
  });
  it('writes decimals with a comma', () => {
    expect(formatQty(1.2, 1)).toBe('1,2');
    expect(formatQty(7, 1)).toBe('7,0');
    expect(formatQty(12.345, 2)).toBe('12,35');
  });
  it('rounds whole numbers', () => {
    expect(formatQty(33.8)).toBe('34');
  });
});

describe('formatRate', () => {
  it('keeps one decimal under 10', () => {
    expect(formatRate(1.2, 'tabela')).toBe('1,2 tabela/ditë');
    expect(formatRate(7.5, 'pila')).toBe('7,5 pila/ditë');
  });
  it('rounds from 10 up', () => {
    expect(formatRate(104, 'panele')).toBe('104 panele/ditë');
    expect(formatRate(30, 'm')).toBe('30 m/ditë');
  });
});

describe('days', () => {
  it('writes the Albanian short month', () => {
    expect(formatDay('2026-11-09')).toBe('9 nën');
    expect(formatDayYear('2026-11-09')).toBe('9 nën 2026');
    expect(formatDay('2027-01-09', true)).toBe('9 jan 2027');
    expect(formatDay(null)).toBe('—');
  });
  it('writes a span with the year once', () => {
    expect(formatSpan('2026-10-26', '2026-12-05')).toBe('26 tet – 5 dhj 2026');
  });
  it('names the month', () => {
    expect(formatMonthLong('2026-12-01')).toBe('dhjetor');
  });
  it('says how far a day is', () => {
    expect(relativeDays('2026-11-09', '2026-11-09')).toBe('sot');
    expect(relativeDays('2026-11-09', '2026-11-10')).toBe('nesër');
    expect(relativeDays('2026-11-09', '2026-11-08')).toBe('dje');
    expect(relativeDays('2026-11-09', '2026-11-12')).toBe('pas 3 ditësh');
    expect(relativeDays('2026-11-09', '2026-11-06')).toBe('3 ditë më parë');
  });
});

describe('instants', () => {
  it('shows the site wall clock (Europe/Belgrade)', () => {
    expect(formatTime('2026-11-09T15:40:00.000Z')).toBe('16:40');
    expect(formatTime('2026-07-09T14:05:00.000Z')).toBe('16:05');
    expect(dayOfInstant('2026-11-09T23:30:00.000Z')).toBe('2026-11-10');
  });
  it('writes the last report as the list shows it', () => {
    expect(
      formatLastReport('2026-11-09', '2026-11-09', '2026-11-09T15:40:00.000Z'),
    ).toBe('Sot, 16:40');
    expect(
      formatLastReport('2026-11-09', '2026-11-08', '2026-11-08T16:05:00.000Z'),
    ).toBe('8 nën');
  });
});

describe('small labels', () => {
  it('writes x of y with the unit', () => {
    expect(formatOf(12, 40, 'tabela')).toBe('12 / 40 tabela');
    expect(formatOf(416, 2080, 'panele')).toBe('416 / 2.080 panele');
  });
  it('rounds the percentage', () => {
    expect(formatPct(0.3)).toBe('30%');
    expect(formatPct(0.5235)).toBe('52%');
    expect(formatPct(0.0706)).toBe('7%');
  });
  it('picks the avatar letters', () => {
    expect(avatarLetters('Vigan')).toBe('VI');
    expect(avatarLetters('Rroni Berisha')).toBe('RB');
  });
});

describe('report sheet labels', () => {
  it('writes the work day with its weekday', () => {
    expect(formatWorkDay('2026-11-24')).toBe('e martë, 24 nën');
    expect(formatWorkDay('2026-11-29')).toBe('e diel, 29 nën');
  });
  it('counts ISO weeks', () => {
    expect(isoWeek('2026-11-24')).toBe(48);
    expect(isoWeek('2026-01-01')).toBe(1);
    expect(isoWeek('2027-01-01')).toBe(53);
  });
  it('writes the photo time in site time', () => {
    expect(formatDayTime('2026-11-24T13:05:00.000Z')).toBe('24 nën, 14:05');
  });
  it('writes how long a report waited', () => {
    const now = new Date('2026-11-24T16:00:00.000Z');
    expect(formatWaited('2026-11-24T15:48:00.000Z', now)).toBe('12 min');
    expect(formatWaited('2026-11-24T14:40:00.000Z', now)).toBe('1 orë 20 min');
    expect(formatWaited('2026-11-24T14:00:00.000Z', now)).toBe('2 orë');
    expect(formatWaited('2026-11-22T15:00:00.000Z', now)).toBe('2 ditë');
    expect(formatWaited('2026-11-24T17:00:00.000Z', now)).toBe('0 min');
  });
});
