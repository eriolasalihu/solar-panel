import { Box, Skeleton } from '@mantine/core';
import { isSameMonth, isToday, parseISO } from 'date-fns';
import { Card } from '@/components/common';
import { cx } from '@/components/common/cx';
import {
  CALENDAR_CATEGORIES,
  CALENDAR_CELL_ITEMS,
  CALENDAR_WEEKDAYS_SHORT,
  TONE_DOT_CLASSES,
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

const Dot = ({ item }: { item: ICalendarItem }) => (
  <span
    aria-hidden
    className={cx(
      'h-1.5 w-1.5 shrink-0 rounded-full',
      TONE_DOT_CLASSES[CALENDAR_CATEGORIES[item.category].tone],
    )}
  />
);

/**
 * The month at a glance: 7 columns, Monday first. Each day lists its first
 * items (dots only on phones); a click selects the day for the day panel.
 */
const MonthGrid = ({
  days,
  byDay,
  month,
  selected,
  onSelect,
  loading,
}: MonthGridProps) => (
  <Card padding='none' className='overflow-hidden'>
    <Box
      aria-hidden
      className='grid grid-cols-7 border-b border-line bg-surface-muted'
    >
      {CALENDAR_WEEKDAYS_SHORT.map((name) => (
        <span
          key={name}
          className='py-1.5 text-center text-xs font-semibold text-secondary'
        >
          {name}
        </span>
      ))}
    </Box>
    <Box className='grid grid-cols-7 [&>*:nth-child(7n)]:border-r-0'>
      {days.map((day) => {
        const date = parseISO(day);
        const items = byDay.get(day) ?? [];
        const outside = !isSameMonth(date, month);
        const today = isToday(date);
        const active = day === selected;
        const more = items.length - CALENDAR_CELL_ITEMS;

        if (loading) {
          return (
            <Box
              key={day}
              className='min-h-[56px] border-b border-r border-line p-1.5 sm:min-h-[104px]'
            >
              <Skeleton height={14} width={20} radius='sm' />
              <Skeleton
                height={10}
                mt={8}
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
              items.length ? pluralize(items.length, 'gjë', 'gjëra') : 'asgjë'
            }`}
            className={cx(
              'flex min-h-[56px] min-w-0 flex-col items-stretch gap-1 border-b border-r border-line p-1 text-left transition-colors focus-visible:relative focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:min-h-[104px] sm:p-1.5',
              active
                ? 'bg-primary-soft'
                : outside
                  ? 'bg-surface-muted hover:bg-surface-hover'
                  : 'hover:bg-surface-hover',
            )}
          >
            <span
              className={cx(
                'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums sm:text-sm',
                today
                  ? 'bg-primary text-on-primary'
                  : outside
                    ? 'text-tertiary'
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

            {/* Wider screens: the first items in words. */}
            <span
              className={cx(
                'hidden min-w-0 flex-col gap-0.5 sm:flex',
                outside && 'opacity-60',
              )}
            >
              {items.slice(0, CALENDAR_CELL_ITEMS).map((item) => (
                <span
                  key={item.key}
                  className={cx(
                    'flex min-w-0 items-center gap-1 text-xs leading-tight',
                    item.done ? 'text-secondary line-through' : 'text-default',
                  )}
                >
                  <Dot item={item} />
                  {item.time && (
                    <span className='shrink-0 tabular-nums text-secondary'>
                      {item.time}
                    </span>
                  )}
                  <span className='truncate'>{item.title}</span>
                </span>
              ))}
              {more > 0 && (
                <span className='text-xs text-secondary'>+{more} të tjera</span>
              )}
            </span>
          </button>
        );
      })}
    </Box>
  </Card>
);

export default MonthGrid;
