import { Box, Text } from '@mantine/core';
import { IconCheck, IconX } from '@tabler/icons-react';
import {
  Card,
  EmptyState,
  SectionHeader,
  TagPill,
  cx,
} from '@/components/common';
import type { BillCheck, BillDetail } from '../api/moneyOut';
import { COMPARED_WITH, formatBp, formatCents } from '../format';
import { TABLE_TD, TABLE_TH } from './tableStyles';

type Line = BillDetail['lines'][number];

/** Column order on page 11: what was agreed, what arrived, the last price. */
const SOURCES = ['proforma', 'contract', 'stock_receipt', 'last_price'];

const qtyText = (qty: number, unit: string | null) =>
  `${qty.toLocaleString('en-US', { maximumFractionDigits: 3 })}${unit ? ` ${unit}` : ''}`;

const signedCents = (c: number) => `${c > 0 ? '+' : ''}${formatCents(c)}`;
const signedBp = (bp: number) => `${bp > 0 ? '+' : ''}${formatBp(bp)}`;

/** "42,000 m × €0.62 / = €26,040.00" */
const Amount = ({
  qty,
  unit,
  priceCents,
  tone,
}: {
  qty: number;
  unit: string | null;
  priceCents: number;
  tone?: 'danger';
}) => (
  <Box className='text-right'>
    <Text
      className={cx(
        'whitespace-nowrap text-sub tabular-nums',
        tone === 'danger' ? 'font-semibold text-danger-fg' : 'text-default',
      )}
    >
      {qtyText(qty, unit)} × {formatCents(priceCents)}
    </Text>
    <Text className='whitespace-nowrap text-caption tabular-nums text-secondary'>
      = {formatCents(Math.round(qty * priceCents))}
    </Text>
  </Box>
);

/** One source's cell for a line: its quantity or price, the rest from the
 * bill, so the totals compare side by side. */
const SourceCell = ({ line, rows }: { line: Line; rows: BillCheck[] }) => {
  if (rows.length === 0) {
    return <Text className='text-right text-sub text-secondary'>—</Text>;
  }
  const over = rows.some((r) => r.result === 'over_tolerance');
  const qtyRow = rows.find((r) => r.measure === 'qty');
  const priceRow = rows.find((r) => r.measure === 'unit_price');
  if (!qtyRow && !priceRow) {
    // Rows saved before each check had its measure: show what was stored.
    const r = rows[0]!;
    return (
      <Text
        className={cx(
          'text-right text-sub tabular-nums',
          over ? 'font-semibold text-danger-fg' : 'text-default',
        )}
      >
        {r.expected == null ? '—' : formatCents(r.expected)}
      </Text>
    );
  }
  return (
    <Box>
      <Amount
        qty={qtyRow?.expected ?? line.qty}
        unit={line.unit}
        priceCents={priceRow?.expected ?? line.unitPriceCents}
        tone={over ? 'danger' : undefined}
      />
      {rows.find((r) => r.ref)?.ref && (
        <Text className='text-right text-caption text-secondary'>
          {rows.find((r) => r.ref)?.ref}
        </Text>
      )}
    </Box>
  );
};

const summaryPill = (label: string, rows: BillCheck[]) => {
  if (rows.length === 0) return null;
  const ok = rows.every((r) => r.result === 'ok');
  return (
    <TagPill
      key={label}
      label={`${label} ${ok ? 'përputhet' : 'nuk përputhet'}`}
      tone={ok ? 'success' : 'danger'}
      icon={ok ? IconCheck : IconX}
      size='md'
    />
  );
};

/** Përputhja (8.5, page 11): one column per source compared, the bill, and
 * the difference against the tolerance. */
const BillMatch = ({ bill: b }: { bill: BillDetail }) => {
  const th = TABLE_TH;
  const td = TABLE_TD;
  const real = b.checks.filter((c) => c.comparedWith !== 'none');
  const sources = SOURCES.filter((s) => real.some((c) => c.comparedWith === s));
  const tolerance = `Toleranca: ${formatBp(b.tolerance.toleranceBp)} ose ${formatCents(b.tolerance.toleranceMinCents)}`;
  const pills = [
    summaryPill(
      'Sasia',
      real.filter(
        (c) =>
          c.measure === 'qty' &&
          (c.comparedWith === 'proforma' || c.comparedWith === 'contract'),
      ),
    ),
    summaryPill(
      'Pranimi',
      real.filter((c) => c.comparedWith === 'stock_receipt'),
    ),
    summaryPill(
      'Çmimi',
      real.filter((c) => c.measure === 'unit_price'),
    ),
  ].filter(Boolean);

  return (
    <Card padding='lg'>
      <SectionHeader
        title='Përputhja'
        description='Krahasohet me atë që u porosit, u pranua në Stoku dhe çmimin e fundit.'
        order={3}
        size='sm'
        className='mb-3'
      />
      <Box className='mb-3 flex flex-wrap items-center gap-2'>
        {pills}
        <TagPill label={tolerance} tone='neutral' size='md' />
      </Box>
      {b.lines.length === 0 ? (
        <EmptyState compact>
          Fatura nuk ka rreshta, kështu që nuk krahasohet. Shkon te borxhi siç
          është.
        </EmptyState>
      ) : (
        <Box className='overflow-x-auto'>
          <table
            className='w-full border-collapse'
            style={{ minWidth: 420 + sources.length * 170 }}
          >
            <thead>
              <tr className='border-b border-line'>
                <th className={th}>Artikulli</th>
                {sources.map((s) => (
                  <th key={s} className={`${th} text-right`}>
                    {COMPARED_WITH[s] ?? s}
                  </th>
                ))}
                <th className={`${th} text-right`}>Fatura</th>
                <th className={`${th} text-right`}>Diferenca</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-line'>
              {b.lines.map((l) => {
                const rows = real.filter((c) => c.billLineId === l.id);
                const over = rows.filter((c) => c.result === 'over_tolerance');
                const diff = rows.reduce(
                  (a, c) => a + (c.differenceCents ?? 0),
                  0,
                );
                const bpRow =
                  over.find((c) => c.differenceBp != null) ??
                  rows
                    .filter((c) => c.differenceBp != null)
                    .sort(
                      (x, y) =>
                        Math.abs(y.differenceBp!) - Math.abs(x.differenceBp!),
                    )[0];
                return (
                  <tr
                    key={l.id}
                    className={over.length ? 'bg-danger-soft' : undefined}
                  >
                    <td className={td}>
                      <Text className='text-sub font-semibold text-default'>
                        {l.description}
                      </Text>
                    </td>
                    {sources.map((s) => (
                      <td key={s} className={td}>
                        <SourceCell
                          line={l}
                          rows={rows.filter((c) => c.comparedWith === s)}
                        />
                      </td>
                    ))}
                    <td className={td}>
                      <Amount
                        qty={l.qty}
                        unit={l.unit}
                        priceCents={l.unitPriceCents}
                      />
                    </td>
                    <td className={`${td} text-right`}>
                      {rows.length === 0 ? (
                        <Text className='text-sub text-secondary'>
                          {COMPARED_WITH.none}
                        </Text>
                      ) : diff === 0 && over.length === 0 ? (
                        <Text className='text-sub font-semibold text-success-fg'>
                          Përputhet
                        </Text>
                      ) : (
                        <Box>
                          <Text
                            className={cx(
                              'whitespace-nowrap text-sub font-semibold tabular-nums',
                              over.length
                                ? 'text-danger-fg'
                                : 'text-success-fg',
                            )}
                          >
                            {signedCents(diff)}
                          </Text>
                          <Text
                            className={cx(
                              'whitespace-nowrap text-caption',
                              over.length ? 'text-danger-fg' : 'text-secondary',
                            )}
                          >
                            {[
                              bpRow?.differenceBp != null
                                ? signedBp(bpRow.differenceBp)
                                : null,
                              over.length
                                ? 'mbi tolerancën'
                                : 'brenda tolerancës',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        </Box>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {real.length === 0 && (
            <Text className='mt-2 text-caption text-secondary'>
              Asnjë rresht nuk kishte me çfarë të krahasohej: nuk ka porosi,
              pranim apo çmim të mëparshëm.
            </Text>
          )}
        </Box>
      )}
    </Card>
  );
};

export default BillMatch;
