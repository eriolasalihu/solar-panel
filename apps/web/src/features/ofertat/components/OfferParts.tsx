import { ActionIcon, Box, Group, Text, Tooltip } from '@mantine/core';
import { IconCheck, IconMinus, IconPlus } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Card, cx, StatusPill, TagPill } from '@/components/common';
import type { CheckOutcome, Fix } from '../shared/ofertat-engine';
import { fmtEur } from '../shared/ofertat-format';
import type { StockPill } from '../shared/ofertat-offer';
import { RESULT_LOOKS, STOCK_TONES, WORDS } from './offerText';

// Small pieces of the offer pages (8.3, 8.5): a numbered part, a stepper,
// a value box, a check row with its fix, the stock tag, the price ruler
// and the string-voltage window.

export type StripState = 'active' | 'done' | 'open' | 'idle';

/** The five parts in a white box: a number (or a tick) and a name (8.2, 8.3). */
export const PartStrip = ({
  items,
}: {
  items: {
    key: string;
    no: number;
    label: string;
    state: StripState;
    href?: string;
  }[];
}) => (
  <Box className='flex gap-1 overflow-x-auto rounded-card bg-surface p-1.5 shadow-card ring-1 ring-line'>
    {items.map((i) => {
      const inner = (
        <>
          <span
            className={cx(
              'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-caption font-bold',
              i.state === 'active' && 'bg-primary text-on-primary',
              i.state === 'done' && 'bg-success-soft text-success-fg',
              i.state === 'open' && 'bg-warning-soft text-warning-fg',
              i.state === 'idle' && 'bg-surface-muted text-secondary',
            )}
          >
            {i.state === 'done' ? <IconCheck size={14} /> : i.no}
          </span>
          <span
            className={cx(
              'whitespace-nowrap text-sub font-semibold',
              i.state === 'idle' ? 'text-secondary' : 'text-default',
            )}
          >
            {i.label}
          </span>
        </>
      );
      const cls = cx(
        'flex flex-1 items-center gap-2 rounded-tile px-3 py-2',
        i.state === 'active' && 'bg-primary-soft',
      );
      return i.href ? (
        <a
          key={i.key}
          href={i.href}
          className={cx(cls, 'transition-colors hover:bg-surface-hover')}
        >
          {inner}
        </a>
      ) : (
        <span key={i.key} className={cls}>
          {inner}
        </span>
      );
    })}
  </Box>
);

/** The round mark of a radio card. */
export const RadioDot = ({ on }: { on: boolean }) => (
  <span
    className={cx(
      'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ring-2 ring-inset',
      on ? 'ring-primary' : 'ring-line-strong',
    )}
  >
    {on && <span className='h-2 w-2 rounded-full bg-primary' />}
  </span>
);

/** A small coloured square and its word (legends). */
export const LegendItem = ({
  className,
  label,
}: {
  className: string;
  label: string;
}) => (
  <span className='inline-flex items-center gap-1.5 text-caption text-secondary'>
    <span className={cx('h-2.5 w-2.5 rounded-[3px]', className)} />
    {label}
  </span>
);

/** One numbered part of the working page ("2 Sistemi"). */
export const OfferPart = ({
  id,
  no,
  title,
  description,
  action,
  children,
}: {
  id: string;
  no: number;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <Card id={id} className='scroll-mt-24'>
    <Group justify='space-between' align='flex-start' wrap='nowrap' mb='md'>
      <Group gap='sm' align='flex-start' wrap='nowrap'>
        <Box className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sub font-bold text-primary-fg'>
          {no}
        </Box>
        <Box>
          <Text className='text-title font-bold text-default'>{title}</Text>
          {description && (
            <Text className='text-sub text-secondary'>{description}</Text>
          )}
        </Box>
      </Group>
      {action}
    </Group>
    {children}
  </Card>
);

/** − value + with a label and one line under it. */
export const Stepper = ({
  label,
  value,
  sub,
  onMinus,
  onPlus,
  disabled,
  minusDisabled,
  plusDisabled,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  onMinus: () => void;
  onPlus: () => void;
  disabled?: boolean;
  minusDisabled?: boolean;
  plusDisabled?: boolean;
}) => (
  <Box className='rounded-tile bg-surface p-3 ring-1 ring-inset ring-line'>
    <Text className='text-caption font-semibold text-secondary'>{label}</Text>
    <Group justify='space-between' wrap='nowrap' mt={4}>
      <ActionIcon
        variant='default'
        radius='xl'
        size='lg'
        aria-label={`${label}: më pak`}
        disabled={disabled || minusDisabled}
        onClick={onMinus}
      >
        <IconMinus size={16} />
      </ActionIcon>
      <Text className='text-display-sm font-extrabold tabular-nums text-default'>
        {value}
      </Text>
      <ActionIcon
        variant='default'
        radius='xl'
        size='lg'
        aria-label={`${label}: më shumë`}
        disabled={disabled || plusDisabled}
        onClick={onPlus}
      >
        <IconPlus size={16} />
      </ActionIcon>
    </Group>
    {sub && (
      <Text className='mt-1 text-center text-caption text-secondary'>
        {sub}
      </Text>
    )}
  </Box>
);

/** A label over a big value ("Fuqia DC 803.88 kWp"). */
export const ValueBox = ({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) => (
  <Box className='rounded-tile bg-surface-muted p-3'>
    <Text className='text-caption font-semibold text-secondary'>{label}</Text>
    <Text className='text-lead font-bold tabular-nums text-default'>
      {value}
    </Text>
    {note && <Text className='text-caption text-secondary'>{note}</Text>}
  </Box>
);

export const ResultPill = ({ result }: { result: CheckOutcome['result'] }) => (
  <StatusPill look={RESULT_LOOKS[result]} size='sm' />
);

export const StockTag = ({
  pill,
  long,
}: {
  pill: StockPill | null;
  long?: boolean;
}) =>
  pill ? (
    <Tooltip label={pill.text} disabled={long || pill.text === pill.short}>
      <span>
        <TagPill
          label={long ? pill.text : pill.short}
          tone={STOCK_TONES[pill.tone]}
        />
      </span>
    </Tooltip>
  ) : null;

/** A check that does not pass: its pill, message and fix button (8.3). */
export const CheckRow = ({
  check,
  onFix,
  fixDisabled,
}: {
  check: CheckOutcome;
  onFix?: (fix: Fix) => void;
  fixDisabled?: boolean;
}) => (
  <Box className='border-t border-line py-3 first:border-t-0'>
    <Group gap='xs' wrap='nowrap' align='flex-start'>
      <ResultPill result={check.result} />
      <Text className='text-sub text-default'>
        {check.message || check.title}
      </Text>
    </Group>
    {check.fix && onFix && (
      <button
        type='button'
        disabled={fixDisabled}
        onClick={() => onFix(check.fix!)}
        className='mt-2 rounded-control bg-primary-soft px-3 py-1.5 text-caption font-semibold text-primary-fg transition-colors hover:bg-surface-hover disabled:opacity-50'
      >
        {check.fix.label}
      </button>
    )}
  </Box>
);

/** One row of "Të gjitha kontrollet": name, required, now, result. */
export const CheckLine = ({
  check,
  extra,
}: {
  check: CheckOutcome;
  extra?: ReactNode;
}) => (
  <Box className='flex flex-wrap items-start justify-between gap-3 border-t border-line py-3 first:border-t-0'>
    <Box className='min-w-0 flex-1'>
      <Text className='text-sub font-semibold text-default'>{check.title}</Text>
      {check.limitText && (
        <Text className='text-caption text-secondary'>
          Kërkohet: {check.limitText}
        </Text>
      )}
      {check.valueText && (
        <Text className='text-caption text-secondary'>
          Tani: {check.valueText}
        </Text>
      )}
      {extra}
    </Box>
    <ResultPill result={check.result} />
  </Box>
);

const pos = (x: number, from: number, to: number) =>
  `${Math.max(0, Math.min(100, ((x - from) / (to - from || 1)) * 100))}%`;

/** "KU QËNDRON ÇMIMI": cost … standard × 1.15 with the zones (6.3). */
export const PriceRuler = ({
  ruler,
}: {
  ruler: {
    fromCents: number;
    toCents: number;
    floorCents: number | null;
    passingCents: number | null;
    priceCents: number;
    standardCents: number;
  };
}) => {
  const { fromCents: a, toCents: b } = ruler;
  const floor = ruler.floorCents ?? a;
  const passing = ruler.passingCents ?? floor;
  // Keep a marker's label inside the ruler near its two ends.
  const align = (at: number) => {
    const p = ((at - a) / (b - a || 1)) * 100;
    return p < 12
      ? 'translate-x-0'
      : p > 88
        ? '-translate-x-full'
        : '-translate-x-1/2';
  };
  return (
    <Box>
      <Group gap='md' mb='sm'>
        {ruler.floorCents !== null && (
          <LegendItem
            className='bg-danger-solid'
            label={`nën ${fmtEur(ruler.floorCents, 0)}: të dy pronarët`}
          />
        )}
        {ruler.passingCents !== null && (
          <LegendItem className='bg-warning-solid' label='kërkon miratim' />
        )}
        <LegendItem
          className='bg-success-solid'
          label={
            ruler.passingCents !== null
              ? `mbi ${fmtEur(ruler.passingCents, 0)}: kalon`
              : 'kalon'
          }
        />
      </Group>
      <Box className='relative'>
        <Box className='relative h-6'>
          <Box
            className={cx(
              'absolute bottom-0 whitespace-nowrap',
              align(ruler.priceCents),
            )}
            style={{ left: pos(ruler.priceCents, a, b) }}
          >
            <Text className='text-caption font-bold text-default'>
              Oferta {fmtEur(ruler.priceCents, 0)}
            </Text>
          </Box>
        </Box>
        <Box className='relative h-3 overflow-hidden rounded-full'>
          <Box
            className='absolute inset-y-0 left-0 bg-danger-solid opacity-70'
            style={{ width: pos(floor, a, b) }}
          />
          <Box
            className='absolute inset-y-0 bg-warning-solid opacity-70'
            style={{
              left: pos(floor, a, b),
              width: `calc(${pos(passing, a, b)} - ${pos(floor, a, b)})`,
            }}
          />
          <Box
            className='absolute inset-y-0 right-0 bg-success-solid opacity-70'
            style={{ left: pos(passing, a, b) }}
          />
        </Box>
        {[
          { at: ruler.priceCents, strong: true },
          { at: ruler.standardCents, strong: false },
        ].map((m) => (
          <Box
            key={String(m.strong)}
            className={cx(
              'absolute -translate-x-1/2 rounded-full',
              m.strong
                ? 'top-5 h-5 w-1 bg-navy'
                : 'top-6 h-5 w-0.5 bg-line-strong',
            )}
            style={{ left: pos(m.at, a, b) }}
          />
        ))}
        <Box className='relative h-6'>
          <Box
            className={cx(
              'absolute top-1.5 whitespace-nowrap',
              align(ruler.standardCents),
            )}
            style={{ left: pos(ruler.standardCents, a, b) }}
          >
            <Text className='text-caption text-secondary'>
              {WORDS.standardShort} {fmtEur(ruler.standardCents, 0)}
            </Text>
          </Box>
        </Box>
      </Box>
      <Group justify='space-between' mt={2}>
        <Text className='text-caption text-tertiary'>
          kostoja {fmtEur(a, 0)}
        </Text>
        <Text className='text-caption text-tertiary'>{fmtEur(b, 0)}</Text>
      </Group>
    </Box>
  );
};

/**
 * "Dritarja e tensionit të vargut" (8.5): four zones (under MPPT, the MPPT
 * window, above MPPT, above the inverter maximum) and three markers.
 */
export const VoltageWindow = ({
  mpptMin,
  mpptMax,
  vdcMax,
  markers,
}: {
  mpptMin: number;
  mpptMax: number;
  vdcMax: number;
  markers: { label: string; volts: number }[];
}) => {
  const top = Math.max(vdcMax * 1.15, ...markers.map((m) => m.volts * 1.05));
  const p = (v: number) => pos(v, 0, top);
  return (
    <Box>
      <Box className='relative h-4 overflow-hidden rounded-full'>
        <Box
          className='absolute inset-y-0 left-0 bg-neutral-soft'
          style={{ width: p(mpptMin) }}
        />
        <Box
          className='absolute inset-y-0 bg-success-solid opacity-70'
          style={{
            left: p(mpptMin),
            width: `calc(${p(mpptMax)} - ${p(mpptMin)})`,
          }}
        />
        <Box
          className='absolute inset-y-0 bg-warning-solid opacity-70'
          style={{
            left: p(mpptMax),
            width: `calc(${p(vdcMax)} - ${p(mpptMax)})`,
          }}
        />
        <Box
          className='absolute inset-y-0 right-0 bg-danger-solid opacity-70'
          style={{ left: p(vdcMax) }}
        />
      </Box>
      <Box className='relative mt-1 h-16'>
        {markers.map((m, i) => (
          <Box
            key={m.label}
            className='absolute -translate-x-1/2 text-center'
            style={{ left: p(m.volts), top: i * 18 }}
          >
            <Text className='whitespace-nowrap text-caption font-semibold text-default'>
              ▲ {m.label}
            </Text>
          </Box>
        ))}
      </Box>
      <Text className='text-caption text-secondary'>
        nën {mpptMin} V: nën dritaren MPPT · {mpptMin} deri {mpptMax} V:
        dritarja MPPT · {mpptMax} deri {vdcMax} V: mbi MPPT · mbi {vdcMax} V:
        mbi maksimumin e invertorit
      </Text>
    </Box>
  );
};
