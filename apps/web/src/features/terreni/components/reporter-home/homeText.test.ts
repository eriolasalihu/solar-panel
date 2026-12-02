import { describe, expect, it } from 'vitest';
import type { ReportView } from '@/features/terreni/shared';
import {
  decisionText,
  reportHeading,
  returnNote,
  statusChip,
  trackerSteps,
  workSummary,
} from './homeText';

const base = {
  id: 'r1',
  reportNo: 28,
  reportDate: '2026-11-24',
  submittedAt: '2026-11-24T14:42:00.000Z', // 15:42 in Kosovo
  status: 'SENT',
  lines: [
    {
      id: 1,
      label: '+3 inverterë · 8.10.1',
      stepTitle: 'Lidhjet e kabllove AC në inverterë',
      unitCode: 'inverterë',
      qtyDelta: 3,
      qtyAccepted: null,
    },
    {
      id: 2,
      label: '+3 inverterë · 8.10.2',
      stepTitle: 'Lidhjet e kabllove DC në inverterë',
      unitCode: 'inverterë',
      qtyDelta: 3,
      qtyAccepted: null,
    },
  ],
  photos: [],
  photosExpected: 4,
  reviewedBy: null,
  reviewNote: null,
  openedAt: null,
  isNoWork: false,
} as unknown as ReportView;
const r = (over: Partial<ReportView>) => ({ ...base, ...over });
const vigan = { id: 3, fullName: 'Vigan Krasniqi' } as ReportView['reviewedBy'];

describe('reporter home (canvas p. 7)', () => {
  it('heads a row: nr · sot/dje/day, time', () => {
    expect(reportHeading(base, '2026-11-24', '2026-11-23')).toBe(
      'nr. 28 · sot, 15:42',
    );
    expect(reportHeading(base, '2026-11-25', '2026-11-24')).toBe(
      'nr. 28 · dje, 15:42',
    );
  });

  it('sums the work and the photos', () => {
    expect(workSummary(base)).toBe('+3 AC · +3 DC inverterë · 4 foto');
    expect(workSummary(r({ isNoWork: true }))).toBe('Ditë pa punë');
  });

  it('chips and the decision text', () => {
    expect(statusChip(base)).toEqual({ label: 'Në shqyrtim', tone: 'primary' });
    expect(decisionText(base)).toBe('pret vendimin');
    const approved = r({ status: 'APPROVED', reviewedBy: vigan });
    expect(statusChip(approved).label).toBe('Miratuar');
    expect(decisionText(approved)).toBe('miratoi Vigan');
    expect(decisionText(r({ ...approved, reviewNote: 'Në rregull.' }))).toBe(
      '«Në rregull.» — Vigan',
    );
    const corrected = r({
      status: 'APPROVED',
      lines: [{ ...base.lines[0]!, qtyAccepted: 2 }],
    });
    expect(statusChip(corrected).label).toBe('Miratuar me korrigjim');
    expect(statusChip(r({ status: 'REJECTED' }))).toEqual({
      label: 'Kthyer',
      tone: 'warning',
    });
  });

  it('tracker: Dërguar · Në shqyrtim · Vendimi', () => {
    expect(trackerSteps(base).map((s) => s.state)).toEqual([
      'done',
      'current',
      'todo',
    ]);
    expect(
      trackerSteps(r({ openedAt: '2026-11-24T15:00:00Z' })).map((s) => s.state),
    ).toEqual(['done', 'done', 'current']);
    const decided = trackerSteps(r({ status: 'REJECTED' }));
    expect(decided.map((s) => s.state)).toEqual(['done', 'done', 'done']);
    expect(decided[2]!.label).toBe('Kthyer');
  });

  it("the engineer's note on a returned report", () => {
    expect(
      returnNote(
        r({
          status: 'REJECTED',
          reviewNote: 'Dërgo një foto nga afër.',
          reviewedBy: vigan,
        }),
      ),
    ).toBe('Dërgo një foto nga afër. — Vigan');
  });
});
