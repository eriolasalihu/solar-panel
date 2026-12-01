import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
  formatBp,
  formatCents,
  formatCentsShort,
  formatFinanceDate,
  formatFinanceMonth,
  formatSignedCents,
  centsToInput,
  parseEuroToCents,
} from './format';

describe('finance format', () => {
  it.each([
    [59240000, '€592,400.00'],
    [17700000, '€177,000.00'],
    [0, '€0.00'],
    [5, '€0.05'],
    [-1205, '−€12.05'],
    [105704400, '€1,057,044.00'],
  ])('formatCents(%i) → %s', (cents, text) =>
    expect(formatCents(cents)).toBe(text),
  );

  it('signed amounts', () => {
    expect(formatSignedCents(2124000)).toBe('+€21,240.00');
    expect(formatSignedCents(-735600)).toBe('−€7,356.00');
  });

  it('short amounts for the chart', () => {
    expect(formatCentsShort(21700000)).toBe('€217k');
    expect(formatCentsShort(45000)).toBe('€450');
  });

  it('dates', () => {
    expect(formatFinanceDate('2026-11-21')).toBe('21 Nën 2026');
    expect(formatFinanceDate('2026-12-06', false)).toBe('6 Dhj');
    expect(formatFinanceDate(null)).toBe('—');
    expect(formatFinanceMonth('2026-11')).toBe('Nëntor 2026');
  });

  it('percentages from basis points', () => {
    expect(formatBp(1800)).toBe('18%');
    expect(formatBp(1250)).toBe('12.5%');
  });
});

// Spec 13.3: no due dates, "late" statuses or reminders anywhere in Financa.
// Checks the source of the new feature (what goes into its bundle).
describe('no due dates or "late" in Financa', () => {
  const BANNED = [/me vones[eë]/i, /afati i pages[eë]s/i, /dit[eë] vones[eë]/i];
  const root = join(__dirname, '..');
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return files(path);
      return /\.(tsx?|json|css)$/.test(name) && !name.endsWith('.test.ts')
        ? [path]
        : [];
    });

  it('no banned string in src/features/finance', () => {
    const hits = files(root).flatMap((path) => {
      const text = readFileSync(path, 'utf8');
      return BANNED.filter((re) => re.test(text)).map((re) => `${path}: ${re}`);
    });
    expect(hits).toEqual([]);
  });

  // Shpenzimet and Rrogat reuse the live Financa's components. The live page
  // keeps its due dates (flag off, unchanged), so these are checked by what
  // v2 actually opens: the salary files in full, and CostsTab only as an
  // expense list (every "late" label there sits behind the bill branch).
  const shared = join(root, '..', '..', 'components', 'finance');
  const v2Page = readFileSync(join(root, 'pages', 'FinanceV2Page.tsx'), 'utf8');

  it('no banned string in the salary screens v2 reuses', () => {
    const hits = [
      'SalariesTab.tsx',
      'SalaryFormModal.tsx',
      'SalaryPayModal.tsx',
    ].flatMap((name) => {
      const text = readFileSync(join(shared, name), 'utf8');
      return BANNED.filter((re) => re.test(text)).map((re) => `${name}: ${re}`);
    });
    expect(hits).toEqual([]);
  });

  it('v2 opens the old costs list only as expenses, never the old bill views', () => {
    expect(v2Page).toContain('kind={FinanceCostKind.EXPENSE}');
    for (const old of [
      'FinanceCostKind.BILL',
      'ClientInvoicesTab',
      'InvoiceDrawer',
      'InvoiceFormModal',
      'CostFormModal',
    ]) {
      expect(v2Page).not.toContain(old);
    }
  });

  it('the costs list keeps every "late" label behind the bill branch', () => {
    const text = readFileSync(join(shared, 'CostsTab.tsx'), 'utf8');
    const lines = text.split('\n');
    const lateLines = lines
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => BANNED.some((re) => re.test(l)));
    expect(lateLines.length).toBeGreaterThan(0);
    for (const { i } of lateLines) {
      const before = lines.slice(Math.max(0, i - 40), i).join('\n');
      expect(before, `CostsTab line ${i + 1}`).toMatch(
        /if \(bill\)|bill \?|bill &&/,
      );
    }
  });
});

describe('parseEuroToCents', () => {
  it.each([
    ['150000', 15_000_000],
    ['150,000.00', 15_000_000],
    ['150.000,00', 15_000_000],
    ['1 250,5', 125_050],
    ['€99.9', 9_990],
    ['1,250', 125_000],
    ['12,50', 1_250],
    ['0.01', 1],
  ])('%s → %d', (text, cents) => {
    expect(parseEuroToCents(text)).toBe(cents);
  });

  it.each(['', 'abc', '1.2.3,456', '12,345,67'])('refuses %j', (text) => {
    expect(parseEuroToCents(text)).toBeNull();
  });

  it('writes cents back for a field', () => {
    expect(centsToInput(15_000_000)).toBe('150000.00');
    expect(centsToInput(1_250)).toBe('12.50');
  });
});
