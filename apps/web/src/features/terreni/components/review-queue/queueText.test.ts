import { describe, expect, it } from 'vitest';
import type { ReviewQueueItem } from '@/features/terreni/shared';
import { nextAfter, queueLine, queueSummary, sentLabel } from './queueText';

const item = (id: string, extra: Partial<ReviewQueueItem> = {}) =>
  ({
    report: { id, photosUploaded: 4, isNoWork: false },
    reporterLabel: '',
    lineLabels: ['+3 AC', '+3 DC inverterë'],
    ...extra,
  }) as unknown as ReviewQueueItem;

describe('review queue words', () => {
  it('writes a row', () => {
    expect(queueSummary(item('a'))).toBe('+3 AC · +3 DC inverterë · 4 foto');
    expect(
      queueSummary({
        ...item('b'),
        report: { ...item('b').report, isNoWork: true },
      }),
    ).toBe('Ditë pa punë');
    // 15:10 in Kosovo = 14:10 UTC in November
    expect(sentLabel('2026-11-24', '2026-11-24T14:10:00Z')).toBe('sot 15:10');
    expect(sentLabel('2026-11-24', '2026-11-23T16:48:00Z')).toBe('dje 17:48');
    expect(sentLabel('2026-11-24', '2026-11-20T08:30:00Z')).toBe(
      '20 nën 09:30',
    );
  });

  it('heads the page in one line', () => {
    expect(queueLine([])).toBe('Asnjë raport nuk pret shqyrtimin tënd');
    expect(
      queueLine([item('a', { group: 'ndalon' }), item('b', { group: 'gati' })]),
    ).toBe('2 raporte presin shqyrtimin tënd, 1 me problem që ndalon punën');
    expect(queueLine([item('a', { group: 'gati' })])).toBe(
      '1 raport pret shqyrtimin tënd',
    );
  });

  it('opens the next report after a decision', () => {
    const order = [item('a'), item('b'), item('c')];
    expect(nextAfter(order, 'b')?.report.id).toBe('c');
    expect(nextAfter(order, 'c')?.report.id).toBe('b');
    expect(nextAfter([item('a')], 'a')).toBeNull();
  });
});
