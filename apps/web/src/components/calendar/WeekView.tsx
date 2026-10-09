import { Box, Skeleton } from '@mantine/core';
import { isToday, parseISO } from 'date-fns';
import { Card } from '@/components/common';
import { cx } from '@/components/common/cx';
import { CALENDAR_WEEKDAYS_SHORT } from '@/config';
import type { ICalendarItem } from '@/interfaces';
import { formatLongDate } from '@/utils';
import DayItems from './DayItems';

type WeekViewProps = {
  /** The week's 7 days, 'yyyy-MM-dd', Monday first. */
  days: string[];
  byDay: Map<string, ICalendarItem[]>;
  selected: string;
  onSelect: (day: string) => void;
  onEdit: (item: ICalendarItem) => void;
  loading?: boolean;
};

/**
 * The week with everything listed per day, hour first. Seven columns on
 * wide screens; narrower screens stack the days so titles stay readable.
 */
const WeekView = ({
  days,
  byDay,
  selected,
  onSelect,
  onEdit,
  loading,
}: WeekViewProps) => (
  <Box className='grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7'>
    {days.map((day, index) => {
      const date = parseISO(day);
      const today = isToday(date);
      const active = day === selected;
      return (
        <Card
          key={day}
          component='section'
          padding='none'
          aria-label={formatLongDate(day)}
          className={cx('min-w-0', active && 'ring-2 ring-primary')}
        >
          <button
            type='button'
            onClick={() => onSelect(day)}
            aria-pressed={active}
            className='flex w-full items-center gap-2 rounded-t-2xl border-b border-line px-3 py-2 text-left hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary'
          >
            <span className='text-xs font-semibold uppercase text-secondary'>
              {CALENDAR_WEEKDAYS_SHORT[index]}
            </span>
            <span
              className={cx(
                'flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-sm font-semibold tabular-nums',
                today ? 'bg-primary text-on-primary' : 'text-default',
              )}
            >
              {date.getDate()}
            </span>
          </button>
          <Box className='p-2'>
            {loading ? (
              <Skeleton height={40} radius='md' />
            ) : (
              <DayItems items={byDay.get(day) ?? []} onEdit={onEdit} compact />
            )}
          </Box>
        </Card>
      );
    })}
  </Box>
);

export default WeekView;
