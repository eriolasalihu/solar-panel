import { Box, Text } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { TagPill } from '@/components/common';
import { cx } from '@/components/common/cx';
import {
  CALENDAR_CATEGORIES,
  CALENDAR_TEXT,
  TONE_EDGE_CLASSES,
  TONE_TEXT_CLASSES,
} from '@/config';
import type { ICalendarItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { calendarHours, formatWeekdayDate } from '@/utils';

type CalendarItemRowProps = {
  item: ICalendarItem;
  /** Opens an ENTRY in the edit form; other items open their `link`. */
  onEdit: (item: ICalendarItem) => void;
  /** The narrow week column: the hour above the title instead of beside it. */
  compact?: boolean;
};

// The title is the row's one real control; its ::after covers the row, so
// the whole row is clickable while the project link stays on top (z-10).
const STRETCH =
  'text-left after:absolute after:inset-0 after:content-[""] focus-visible:outline-none';

/**
 * One thing on the calendar: the hour (or "Gjithë ditën"), the title, one
 * detail line and the project. The left bar and icon say the category;
 * done items are struck through lightly, late ones say so in red.
 */
const CalendarItemRow = ({
  item,
  onEdit,
  compact = false,
}: CalendarItemRowProps) => {
  const look = CALENDAR_CATEGORIES[item.category];
  const CategoryIcon = look.icon;
  const hours = calendarHours(item) ?? CALENDAR_TEXT.allDay;
  const titleClass = cx(
    STRETCH,
    'min-w-0 break-words text-sm font-semibold',
    item.done
      ? 'text-secondary line-through decoration-1'
      : 'text-default hover:underline',
  );

  const title =
    item.source === 'ENTRY' ? (
      <button type='button' className={titleClass} onClick={() => onEdit(item)}>
        {item.title}
      </button>
    ) : item.link ? (
      <Link to={item.link} className={titleClass}>
        {item.title}
      </Link>
    ) : (
      <span
        className={cx(
          'min-w-0 break-words text-sm font-semibold',
          item.done
            ? 'text-secondary line-through decoration-1'
            : 'text-default',
        )}
      >
        {item.title}
      </span>
    );

  return (
    <Box
      className={cx(
        'relative flex min-w-0 rounded-lg border-l-4 bg-surface ring-1 ring-line transition-colors hover:bg-surface-hover [&:has(:focus-visible)]:outline [&:has(:focus-visible)]:outline-2 [&:has(:focus-visible)]:outline-primary',
        TONE_EDGE_CLASSES[look.tone],
        compact ? 'flex-col gap-0.5 px-2 py-1.5' : 'gap-3 px-3 py-2',
      )}
    >
      <Text
        component='div'
        className={cx(
          'flex shrink-0 items-start gap-1.5 text-secondary tabular-nums',
          compact ? 'text-xs' : 'w-[88px] pt-px text-sm',
        )}
      >
        <CategoryIcon
          size={compact ? 13 : 15}
          aria-label={look.label}
          className={cx('mt-0.5 shrink-0', TONE_TEXT_CLASSES[look.tone])}
        />
        <span>{hours}</span>
      </Text>
      <Box className='min-w-0 flex-1'>
        <Box className='flex flex-wrap items-center gap-x-1.5 gap-y-1'>
          {item.done && (
            <IconCheck
              size={15}
              aria-label={CALENDAR_TEXT.done}
              className='shrink-0 text-success-fg'
            />
          )}
          {title}
          {item.late && !item.done && (
            <TagPill label={CALENDAR_TEXT.late} tone='danger' />
          )}
        </Box>
        {item.detail && (
          <Text
            className={cx(
              'text-secondary',
              compact ? 'line-clamp-2 text-xs' : 'text-sm',
            )}
          >
            {item.detail}
          </Text>
        )}
        {item.endDate && item.endDate !== item.date && (
          <Text className='text-xs text-secondary'>
            {formatWeekdayDate(item.date)} – {formatWeekdayDate(item.endDate)}
          </Text>
        )}
        {item.project && (
          <Link
            to={projectPath(item.project.id)}
            className={cx(
              'relative z-10 inline-block max-w-full truncate text-primary-fg hover:underline',
              compact ? 'text-xs' : 'text-sm',
            )}
          >
            {item.project.title}
          </Link>
        )}
      </Box>
    </Box>
  );
};

export default CalendarItemRow;
