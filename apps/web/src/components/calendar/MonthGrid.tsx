import { Box, Skeleton } from '@mantine/core';
import { isSameMonth, isToday, parseISO } from 'date-fns';
import { Card } from '@/components/common';
import { cx } from '@/components/common/cx';
import {
  CALENDAR_CATEGORIES,
  CALENDAR_CELL_ITEMS,
  CALENDAR_WEEKDAYS_SHORT,
  TONE_DOT_CLASSES,
  type Tone,
} from '@/config';
import type { ICalendarItem } from '@/interfaces';
import { formatLongDate, pluralize } from '@/utils';

type MonthGridProps = {
  /** The grid's days, 'yyyy-MM-dd', Monday first (full weeks). */
  days: string[];
  byDay: Map<string, ICalendarItem[]>;
  /** Any day of the month shown; days outside it are dimmed. */
  month: Date;
  selected: string;
  onSelect: (day: string) => void;
  loading?: boolean;
};

/** A one-day item's chip: its category's soft tint. */
const CHIP: Record<Tone, string> = {
  primary: 'bg-primary-soft text-primary-fg',
  accent: 'bg-accent-soft text-accent-fg',
  success: 'bg-success-soft text-success-fg',
  warning: 'bg-warning-soft text-warning-fg',
  danger: 'bg-danger-soft text-danger-fg',
  info: 'bg-info-soft text-info-fg',
  neutral: 'bg-neutral-soft text-neutral-fg',
};

/** A multi-day item's bar: its category's full colour (field work navy). */
const BAR: Record<Tone, string> = {
  primary: 'bg-primary text-on-primary',
  accent: 'bg-accent text-on-accent',
  success: 'bg-navy text-on-navy',
  warning: 'bg-warning-solid text-on-primary',
  danger: 'bg-danger-solid text-on-primary',
  info: 'bg-info-solid text-on-primary',
  neutral: 'bg-neutral-solid text-on-primary',
};

/** Bars shown under a week before "+N". */
const WEEK_BARS = 3;

const spans = (item: ICalendarItem) =>
  item.endDate !== null && item.endDate !== item.date;

const Dot = ({ item }: { item: ICalendarItem }) => (
  <span
    aria-hidden
    className={cx(
      'h-1.5 w-1.5 shrink-0 rounded-full',
      TONE_DOT_CLASSES[CALENDAR_CATEGORIES[item.category].tone],
    )}
  />
);

/** "! Mate kabllon…" late, "✓ Kontroll…" done, else the title in its tint. */
const Chip = ({ item }: { item: ICalendarItem }) => (
  <span
    className={cx(
      'block min-w-0 truncate rounded-md px-1.5 py-[3px] text-[12px] font-semibold leading-tight',
      item.done
        ? 'bg-surface-muted text-secondary'
        : item.late
          ? CHIP.danger
          : CHIP[CALENDAR_CATEGORIES[item.category].tone],
    )}
  >
    {item.done ? '✓ ' : item.late ? '! ' : ''}
    {item.time && <span className='tabular-nums'>{item.time} </span>}
    {item.title}
  </span>
);

type Bar = { item: ICalendarItem; from: number; to: number };

/** The multi-day items crossing a week, as column spans 1–7. */
const barsOf = (week: string[], byDay: MonthGridProps['byDay']): Bar[] => {
  const seen = new Map<string, Bar>();
  week.forEach((day, col) => {
    for (const item of byDay.get(day) ?? []) {
      if (!spans(item)) continue;
      const bar = seen.get(item.key);
      if (bar) bar.to = col;
      else seen.set(item.key, { item, from: col, to: col });
    }
  });
  return [...seen.values()].sort(
    (a, b) => a.from - b.from || b.to - b.from - (a.to - a.from),
  );
};

/**
 * The month at a glance: 7 columns, Monday first, one row per week. A day
 * lists its one-day items as small tinted chips ("!" late, "✓" done);
 * work that runs several days (field phases) is one bar across the week,
 * "▶" where it starts and "◀" where it ends. Phones show dots instead. A
 * click on a day, or on a bar, selects that day for the day panel.
 */
const MonthGrid = ({
  days,
  byDay,
  month,
  selected,
  onSelect,
  loading,
}: MonthGridProps) => {
  const weeks: string[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  return (
    <Card padding='none' className='overflow-hidden'>
      <Box aria-hidden className='grid grid-cols-7 border-b border-line'>
        {CALENDAR_WEEKDAYS_SHORT.map((name) => (
          <span
            key={name}
            className='px-2 py-3 text-label uppercase tracking-label text-secondary sm:px-3'
          >
            {name}
          </span>
        ))}
      </Box>
      {weeks.map((week) => {
        const bars = loading ? [] : barsOf(week, byDay);
        const moreBars = bars.length - WEEK_BARS;
        return (
          <Box key={week[0]} className='border-b border-line last:border-b-0'>
            <Box className='grid grid-cols-7 [&>*:nth-child(7n)]:border-r-0'>
              {week.map((day) => {
                const date = parseISO(day);
                const items = byDay.get(day) ?? [];
                const single = items.filter((item) => !spans(item));
                const outside = !isSameMonth(date, month);
                const today = isToday(date);
                const active = day === selected;
                const more = single.length - CALENDAR_CELL_ITEMS;

                if (loading) {
                  return (
                    <Box
                      key={day}
                      className='min-h-[56px] border-r border-line p-2 sm:min-h-[112px]'
                    >
                      <Skeleton height={14} width={20} radius='sm' />
                      <Skeleton
                        height={12}
                        mt={10}
                        radius='sm'
                        className='hidden sm:block'
                      />
                    </Box>
                  );
                }

                return (
                  <button
                    key={day}
                    type='button'
                    onClick={() => onSelect(day)}
                    aria-pressed={active}
                    aria-label={`${formatLongDate(day)}: ${
                      items.length
                        ? pluralize(items.length, 'gjë', 'gjëra')
                        : 'asgjë'
                    }`}
                    className={cx(
                      'flex min-h-[56px] min-w-0 flex-col items-stretch gap-1.5 border-r border-line p-1.5 text-left transition-colors focus-visible:relative focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:min-h-[112px] sm:p-2.5',
                      active ? 'bg-primary-soft' : 'hover:bg-surface-hover',
                    )}
                  >
                    <span
                      className={cx(
                        'flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold tabular-nums sm:text-[15px]',
                        today
                          ? 'bg-navy text-on-navy'
                          : outside
                            ? 'font-medium text-tertiary'
                            : 'text-default',
                      )}
                    >
                      {date.getDate()}
                    </span>

                    {/* Phones: one dot per item, up to four. */}
                    {items.length > 0 && (
                      <span className='flex flex-wrap items-center gap-0.5 px-0.5 sm:hidden'>
                        {items.slice(0, 4).map((item) => (
                          <Dot key={item.key} item={item} />
                        ))}
                        {items.length > 4 && (
                          <span className='text-[10px] leading-none text-secondary'>
                            +
                          </span>
                        )}
                      </span>
                    )}

                    {/* Wider screens: the one-day items as chips. */}
                    <span
                      className={cx(
                        'hidden min-w-0 flex-col gap-1 sm:flex',
                        outside && 'opacity-60',
                      )}
                    >
                      {single.slice(0, CALENDAR_CELL_ITEMS).map((item) => (
                        <Chip key={item.key} item={item} />
                      ))}
                      {more > 0 && (
                        <span className='px-1 text-xs font-medium text-secondary'>
                          +{more} të tjera
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </Box>

            {/* The week's multi-day work, as bars across the days. */}
            {bars.length > 0 && (
              <Box className='hidden grid-cols-7 gap-y-1.5 px-1.5 pb-2.5 sm:grid'>
                {bars.slice(0, WEEK_BARS).map(({ item, from, to }) => {
                  const starts = item.date >= week[0]!;
                  const ends = (item.endDate ?? item.date) <= week[6]!;
                  return (
                    <button
                      key={item.key}
                      type='button'
                      onClick={() => onSelect(week[from]!)}
                      title={item.title}
                      style={{ gridColumn: `${from + 1} / ${to + 2}` }}
                      className={cx(
                        'mx-0.5 flex h-7 min-w-0 items-center gap-1 truncate rounded-[9px] px-2.5 text-left text-[12.5px] font-bold transition-[filter] hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
                        item.done
                          ? 'bg-line-strong text-secondary'
                          : item.late
                            ? BAR.danger
                            : BAR[CALENDAR_CATEGORIES[item.category].tone],
                      )}
                    >
                      {starts && <span aria-hidden>▶</span>}
                      <span className='truncate'>{item.title}</span>
                      {ends && <span aria-hidden>◀</span>}
                    </button>
                  );
                })}
                {moreBars > 0 && (
                  <span className='col-span-7 px-1.5 text-xs font-medium text-secondary'>
                    + {pluralize(moreBars, 'punë tjetër', 'punë të tjera')} në
                    terren këtë javë
                  </span>
                )}
              </Box>
            )}
          </Box>
        );
      })}
    </Card>
  );
};

export default MonthGrid;
