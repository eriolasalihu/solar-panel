import { Box, Text } from '@mantine/core';
import {
  IconAlertOctagon,
  IconAlertTriangle,
  IconPackageExport,
  IconPackageImport,
} from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import type { ReactNode } from 'react';
import { useDamageReports, useStockMovements } from '@/api/queries';
import {
  LoadState,
  Panel,
  StatCard,
  StatusPill,
  TagPill,
} from '@/components/common';
import { ProductImage } from '@/components/stock';
import {
  DAMAGE_LOCATIONS,
  DAMAGE_STATUS_LOOKS,
  STOCK_LOAD_ERRORS,
} from '@/config';
import {
  StockMovementType,
  type ICompanyReport,
  type IStockMovement,
  type StockProductRef,
} from '@/interfaces';
import { stockTabPath } from '@/routes/paths';
import { formatDayLabel, formatQuantity, pluralize } from '@/utils';
import { ReportStock } from '@/components/reports';

/** One product's movements in the week, added up. */
type ProductTotal = {
  product: StockProductRef;
  quantity: number;
  times: number;
  /** Projects (out) or shipments (in) it went to / came from. */
  where: string[];
};

const totalsByProduct = (
  movements: IStockMovement[],
  whereOf: (m: IStockMovement) => string | null,
) => {
  const byId = new Map<number, ProductTotal>();
  for (const m of movements) {
    const row = byId.get(m.product.id) ?? {
      product: m.product,
      quantity: 0,
      times: 0,
      where: [],
    };
    row.quantity += Math.abs(m.quantity);
    row.times += 1;
    const where = whereOf(m);
    if (where && !row.where.includes(where)) row.where.push(where);
    byId.set(m.product.id, row);
  }
  return [...byId.values()].sort(
    (a, b) => b.times - a.times || a.product.name.localeCompare(b.product.name),
  );
};

/** A product line: photo, name, where it went, the quantity on the right. */
const ProductLine = ({
  product,
  detail,
  trailing,
}: {
  product: StockProductRef;
  detail: ReactNode;
  trailing: ReactNode;
}) => (
  <Box component='li' className='flex items-center gap-3 py-2.5'>
    <ProductImage imageUrl={product.imageUrl} name={product.name} size='md' />
    <Box className='min-w-0 flex-1'>
      <Text className='truncate text-sm font-medium text-default'>
        {product.name}
      </Text>
      <Text className='truncate text-xs text-secondary'>{detail}</Text>
    </Box>
    <Box className='shrink-0 text-right'>{trailing}</Box>
  </Box>
);

const Empty = ({ children }: { children: ReactNode }) => (
  <Text className='text-sm text-secondary'>{children}</Text>
);

/**
 * The stock manager's (Besi's) weekly report, the week's stock only: what
 * left the warehouse (by product, for which projects), what came in, what
 * got damaged, and what is short now with what is on its way. Four tiles
 * on top in the company report's style.
 */
const ReportStockWeek = ({
  report,
}: {
  /** The week and its stock (GET /reports/stock), not the whole report. */
  report: Pick<ICompanyReport, 'week' | 'stock'>;
}) => {
  const from = format(parseISO(report.week.start), 'yyyy-MM-dd');
  const to = format(parseISO(report.week.end), 'yyyy-MM-dd');
  const movements = useStockMovements({ from, to });
  const damages = useDamageReports();

  const all = movements.data ?? [];
  const used = totalsByProduct(
    all.filter((m) => m.type === StockMovementType.OUT),
    (m) => m.project?.title ?? null,
  );
  const received = totalsByProduct(
    all.filter((m) => m.type === StockMovementType.IN),
    (m) => m.shipment?.name ?? null,
  );
  const damagedThisWeek = (damages.data ?? [])
    .filter((d) => {
      const day = format(parseISO(d.createdAt), 'yyyy-MM-dd');
      return day >= from && day <= to;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const { stock } = report;

  return (
    <Box className='flex flex-col gap-4'>
      <Box className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          layout='tile'
          icon={IconPackageExport}
          label='Dolën nga depoja'
          value={used.length}
          note={`${pluralize(used.length, 'produkt', 'produkte')} · ${pluralize(
            used.reduce((n, u) => n + u.times, 0),
            'dalje',
            'dalje',
          )}`}
          tone='neutral'
          to={stockTabPath('movements')}
        />
        <StatCard
          layout='tile'
          icon={IconPackageImport}
          label='Hynë në depo'
          value={received.length}
          note={pluralize(received.length, 'produkt', 'produkte')}
          tone='neutral'
          to={stockTabPath('movements')}
        />
        <StatCard
          layout='tile'
          icon={IconAlertOctagon}
          label='Të dëmtuara'
          // No count until the damages are in: a 0 would be a guess.
          value={damages.data ? damagedThisWeek.length : '–'}
          note={
            stock.damagedWaiting > 0
              ? `${stock.damagedWaiting} presin vendim`
              : 'asnjë nuk pret vendim'
          }
          tone={damagedThisWeek.length > 0 ? 'warning' : 'neutral'}
          highlight={stock.damagedWaiting > 0}
          to={stockTabPath('damaged')}
        />
        <StatCard
          layout='tile'
          icon={IconAlertTriangle}
          label='Mungojnë tani'
          value={stock.attention.length}
          note={
            stock.attention.length > 0
              ? 'nën minimum ose mbaruar'
              : 'depoja në rregull'
          }
          tone={stock.attention.length > 0 ? 'danger' : 'neutral'}
          highlight={stock.attention.length > 0}
          to={stockTabPath('products')}
        />
      </Box>

      <LoadState
        loading={movements.isLoading}
        error={movements.isError ? STOCK_LOAD_ERRORS.movements : null}
        empty={null}
      >
        <Box className='grid items-start gap-4 lg:grid-cols-2'>
          <Panel
            title='Çka u harxhua'
            description='Çka doli nga depoja këtë javë, për cilat projekte.'
            compact
          >
            {used.length === 0 ? (
              <Empty>Asgjë nuk doli nga depoja këtë javë.</Empty>
            ) : (
              <Box component='ul' className='-my-2.5 divide-y divide-line'>
                {used.map((u) => (
                  <ProductLine
                    key={u.product.id}
                    product={u.product}
                    detail={
                      u.where.length > 0
                        ? u.where.join(', ')
                        : pluralize(u.times, 'dalje', 'dalje')
                    }
                    trailing={
                      <Text className='text-sm font-semibold tabular-nums text-default'>
                        {formatQuantity(u.quantity, u.product.unit)}
                      </Text>
                    }
                  />
                ))}
              </Box>
            )}
          </Panel>

          <Panel
            title='Çka u dëmtua'
            description='Dëmtimet e raportuara këtë javë dhe vendimi.'
            compact
          >
            {/* Its own list, so it waits for (or fails on) its own data
                and never says "nothing" before it knows. */}
            <LoadState
              loading={damages.isLoading}
              error={damages.isError ? STOCK_LOAD_ERRORS.damage : null}
              empty={null}
              rows={2}
            >
              {damagedThisWeek.length === 0 ? (
                <Empty>Asgjë nuk u dëmtua këtë javë.</Empty>
              ) : (
                <Box component='ul' className='-my-2.5 divide-y divide-line'>
                  {damagedThisWeek.map((d) => (
                    <ProductLine
                      key={d.id}
                      product={d.product}
                      detail={[
                        formatQuantity(d.quantity, d.product.unit),
                        DAMAGE_LOCATIONS[d.location].short,
                        d.project?.title,
                        formatDayLabel(d.createdAt),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      trailing={
                        <StatusPill
                          look={DAMAGE_STATUS_LOOKS[d.status]}
                          size='sm'
                        />
                      }
                    />
                  ))}
                </Box>
              )}
            </LoadState>
          </Panel>

          <Panel
            title='Çka hyri në depo'
            description='Malli që arriti ose u shtua këtë javë.'
            compact
          >
            {received.length === 0 ? (
              <Empty>Asgjë nuk hyri në depo këtë javë.</Empty>
            ) : (
              <Box component='ul' className='-my-2.5 divide-y divide-line'>
                {received.map((r) => (
                  <ProductLine
                    key={r.product.id}
                    product={r.product}
                    detail={
                      r.where.length > 0
                        ? r.where.join(', ')
                        : pluralize(r.times, 'hyrje', 'hyrje')
                    }
                    trailing={
                      <TagPill
                        label={`+${formatQuantity(r.quantity, r.product.unit)}`}
                        tone='success'
                      />
                    }
                  />
                ))}
              </Box>
            )}
          </Panel>

          <ReportStock stock={stock} all title='Mungesat dhe malli që vjen' />
        </Box>
      </LoadState>
    </Box>
  );
};

export default ReportStockWeek;
