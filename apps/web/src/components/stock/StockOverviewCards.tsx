import './stock-reference.css';
import { Box, Button, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconCircleCheck,
  IconPackages,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import warehouseArt from '@/assets/stock/stock-warehouse.svg';
import { cx } from '@/components/common';
import { STOCK_STATUS_SHORT } from '@/config';
import type { IStockOverview } from '@/interfaces';
import { stockProductPath } from '@/routes/paths';

/** The donut's three parts, in the order they are drawn. */
const PARTS = [
  { key: 'ok', label: STOCK_STATUS_SHORT.OK, tone: 'stk-ok' },
  { key: 'low', label: STOCK_STATUS_SHORT.LOW, tone: 'stk-low' },
  { key: 'out', label: STOCK_STATUS_SHORT.OUT, tone: 'stk-out' },
] as const;

type PartKey = (typeof PARTS)[number]['key'];

/** «Hapi tani»'s button, by what the alert is about; it opens the product. */
const NEXT_ACTION: Record<IStockOverview['alerts'][number]['level'], string> = {
  OUT: 'Shiko produktin',
  LOW: 'Shiko sasinë',
  TIGHT: 'Verifiko rezervimin',
};

/** How many products are fine, under their minimum and out of stock. */
const stockShares = (o: IStockOverview): Record<PartKey, number> => {
  const out = Math.max(0, o.outOfStockCount);
  const low = Math.max(0, o.belowMinimumCount - out);
  const ok = Math.max(0, o.productCount - o.belowMinimumCount);
  return { ok, low, out };
};

const RADIUS = 30;
const CIRCLE = 2 * Math.PI * RADIUS;

/** A ring in three parts, the total in the middle. */
const Donut = ({
  shares,
  total,
}: {
  shares: Record<PartKey, number>;
  total: number;
}) => {
  const sum = shares.ok + shares.low + shares.out;
  let start = 0;
  return (
    <Box className='relative grid size-[92px] shrink-0 place-items-center'>
      <svg
        viewBox='0 0 80 80'
        className='absolute inset-0 size-full -rotate-90'
        aria-hidden
      >
        <circle
          cx='40'
          cy='40'
          r={RADIUS}
          fill='none'
          strokeWidth='10'
          className='stroke-surface-sunken'
        />
        {sum > 0 &&
          PARTS.map(({ key, tone }) => {
            const length = (shares[key] / sum) * CIRCLE;
            const offset = start;
            start += length;
            if (length <= 0) return null;
            return (
              <circle
                key={key}
                cx='40'
                cy='40'
                r={RADIUS}
                fill='none'
                strokeWidth='10'
                stroke='currentColor'
                className={tone}
                strokeDasharray={`${length} ${CIRCLE - length}`}
                strokeDashoffset={-offset}
              />
            );
          })}
      </svg>
      <span className='relative text-[26px] font-extrabold leading-none text-default'>
        {total}
      </span>
    </Box>
  );
};

/**
 * Above the products: what the normal stock holds (a navy card), how the
 * products stand (a ring: fine, under the minimum, out) and the first
 * thing to look at (the server's first alert), each from the overview the
 * page already reads.
 */
const StockOverviewCards = ({
  overview,
  categoryCount,
}: {
  overview: IStockOverview;
  /** Categories that have at least one product. */
  categoryCount: number;
}) => {
  const navigate = useNavigate();
  const shares = stockShares(overview);
  const next = overview.alerts[0] ?? null;

  return (
    <Box className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
      {/* What the stock holds. */}
      <Box className='stk-hero relative isolate min-h-[132px] overflow-hidden rounded-card px-5 py-4 text-on-navy shadow-card md:col-span-2 xl:col-span-1'>
        <img
          src={warehouseArt}
          alt=''
          aria-hidden
          className='pointer-events-none absolute -bottom-2 right-0 -z-10 h-[124%] max-w-[62%] object-contain object-right-bottom opacity-95'
        />
        <Text className='flex items-center gap-2 text-sm font-semibold text-on-navy'>
          <IconPackages size={18} aria-hidden className='stk-cyan' />
          Stoku normal
        </Text>
        <Text className='mt-2 flex items-baseline gap-2.5 text-on-navy'>
          <span className='text-[40px] font-extrabold leading-none tracking-tightest'>
            {overview.productCount}
          </span>
          <span className='text-lg font-semibold'>
            {overview.productCount === 1 ? 'produkt' : 'produkte'}
          </span>
        </Text>
        <Text className='mt-2 stk-cyan text-sm font-semibold'>
          {categoryCount} kategori
        </Text>
      </Box>

      {/* How the products stand. */}
      <Box className='rounded-card bg-surface px-5 py-4 shadow-card dark:ring-1 dark:ring-line'>
        <Text className='text-title text-default'>Gjendja e produkteve</Text>
        <Box className='mt-2 flex items-center gap-5'>
          <Donut shares={shares} total={overview.productCount} />
          <Box component='ul' className='flex min-w-0 flex-1 flex-col gap-1.5'>
            {PARTS.map(({ key, label, tone }) => (
              <Box
                component='li'
                key={key}
                className='flex items-center justify-between gap-3 text-sm'
              >
                <span className='flex min-w-0 items-center gap-2 text-default'>
                  <span
                    aria-hidden
                    className={cx(
                      'size-2.5 shrink-0 rounded-[3px] bg-current',
                      tone,
                    )}
                  />
                  {label}
                </span>
                <span className='font-bold tabular-nums text-default'>
                  {shares[key]}
                </span>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>

      {/* The first thing to look at. */}
      <Box className='flex flex-col rounded-card bg-surface px-5 py-4 shadow-card dark:ring-1 dark:ring-line'>
        <Text className='flex items-center gap-2 text-title text-default'>
          {next ? (
            <IconAlertTriangle
              size={18}
              aria-hidden
              className='text-warning-fg'
            />
          ) : (
            <IconCircleCheck
              size={18}
              aria-hidden
              className='text-success-fg'
            />
          )}
          Hapi tani
        </Text>
        {next ? (
          <>
            <Text className='mt-2 text-[15px] font-semibold text-default'>
              {next.title}
            </Text>
            <Text className='mt-0.5 line-clamp-2 text-sub text-secondary'>
              {next.detail}
            </Text>
            <Box className='mt-auto pt-3'>
              <Button
                size='xs'
                variant='light'
                radius='md'
                className='!bg-warning-soft !text-warning-fg'
                rightSection={<IconChevronRight size={14} aria-hidden />}
                onClick={() => void navigate(stockProductPath(next.productId))}
              >
                {NEXT_ACTION[next.level]}
              </Button>
            </Box>
          </>
        ) : (
          <Text className='mt-2 text-sub text-secondary'>
            Asgjë për të bërë tani: çdo produkt është mbi minimum.
          </Text>
        )}
      </Box>
    </Box>
  );
};

export default StockOverviewCards;
