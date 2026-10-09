import { Box, Button } from '@mantine/core';
import { cx } from '@/components/common/cx';
import {
  CALENDAR_CATEGORIES,
  CALENDAR_CATEGORY_ORDER,
  TONE_DOT_CLASSES,
} from '@/config';
import type { CalendarCategory } from '@/interfaces';

type CategoryFilterProps = {
  counts: Record<CalendarCategory, number>;
  hidden: CalendarCategory[];
  onToggle: (category: CalendarCategory) => void;
  onShowAll: () => void;
};

/**
 * One chip per colour group, all on by default; a tap hides or shows that
 * group. Counts cover the visible range, filtered or not. Scrolls sideways
 * on phones instead of wrapping.
 */
const CategoryFilter = ({
  counts,
  hidden,
  onToggle,
  onShowAll,
}: CategoryFilterProps) => (
  <Box
    role='group'
    aria-label='Shfaq llojet'
    className='-mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0 [&::-webkit-scrollbar]:hidden'
  >
    {CALENDAR_CATEGORY_ORDER.map((category) => {
      const { label, tone } = CALENDAR_CATEGORIES[category];
      const on = !hidden.includes(category);
      return (
        <button
          key={category}
          type='button'
          aria-pressed={on}
          onClick={() => onToggle(category)}
          className={cx(
            'flex h-8 shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            on
              ? 'border-line-strong bg-surface text-default'
              : 'border-line bg-surface-muted text-tertiary line-through',
          )}
        >
          <span
            aria-hidden
            className={cx(
              'h-2.5 w-2.5 rounded-full',
              TONE_DOT_CLASSES[tone],
              !on && 'opacity-40',
            )}
          />
          {label}
          <span className='rounded-full bg-surface-muted px-1.5 py-0.5 text-xs leading-none text-secondary tabular-nums'>
            {counts[category]}
          </span>
        </button>
      );
    })}
    {hidden.length > 0 && (
      <Button
        size='compact-sm'
        variant='subtle'
        className='shrink-0'
        onClick={onShowAll}
      >
        Shfaq të gjitha
      </Button>
    )}
  </Box>
);

export default CategoryFilter;
