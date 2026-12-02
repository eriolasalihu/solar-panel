import { describe, expect, it } from 'vitest';
import type { AutoCheck } from '@/features/terreni/shared';
import {
  checksHeading,
  crewLabel,
  decidedLabel,
  sortChecks,
} from './sheetText';

const check = (
  code: AutoCheck['code'],
  level: AutoCheck['level'],
): AutoCheck => ({ code, level, message: code });

describe('report sheet words', () => {
  it('puts failed checks first, each group in the spec order', () => {
    const sorted = sortChecks([
      check('koha', 'warn'),
      check('sasia', 'ok'),
      check('vendi', 'ok'),
      check('fotot', 'block'),
      check('radha', 'warn'),
      check('ritmi', 'ok'),
    ]);
    expect(sorted.map((c) => c.code)).toEqual([
      'fotot',
      'radha',
      'koha',
      'vendi',
      'sasia',
      'ritmi',
    ]);
  });

  it('heads the panel with the worst level, and as a record once decided', () => {
    const one = [
      check('vendi', 'warn'),
      ...['sasia', 'radha', 'fotot', 'ritmi', 'koha'].map((c) =>
        check(c as AutoCheck['code'], 'ok'),
      ),
    ];
    expect(checksHeading(one, false)).toEqual({
      tone: 'warn',
      title: "1 pikë për t'u parë para miratimit",
      summary: 'Kontrolli automatik · 5 nga 6 në rregull',
    });
    expect(checksHeading(one, true).title).toBe(
      "1 pikë për t'u parë në dërgim",
    );
    expect(
      checksHeading([check('fotot', 'block'), check('koha', 'block')], false)
        .title,
    ).toBe('2 pika ndalojnë miratimin');
    expect(checksHeading([check('koha', 'ok')], false)).toMatchObject({
      tone: 'good',
      title: 'Kontrolli në rregull',
    });
  });

  it('writes the crew and the decision step', () => {
    expect(crewLabel(1)).toBe('1 punëtor');
    expect(crewLabel(6)).toBe('6 punëtorë');
    expect(decidedLabel('APPROVED')).toBe('Miratuar dhe ruajtur në Arkiv');
    expect(decidedLabel('REJECTED')).toBe('Kthyer për korrigjim');
    expect(decidedLabel('SENT')).toBe('Vendimi i inxhinierit');
  });
});
