import { Box } from '@mantine/core';
import { cx } from './cx';

type FilterPillsProps<T extends string> = {
  options: { value: T; label: string; count: number }[];
  value: T;
  onChange: (value: T) => void;
  /** 'lg': 44px tall pills in bigger type, for phone-first screens. */
  size?: 'md' | 'lg';
};

const SIZE_CLASSES = {
  md: 'h-9 text-sm',
  lg: 'h-11 text-base',
} as const;

/**
 * The filter row above a list: pills with counts, one active. Scrolls
 * sideways on phones instead of wrapping (scrollbar hidden); pills use a
 * real border, not a ring, so the scroll container can't clip it.
 */
function FilterPills<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
}: FilterPillsProps<T>) {
  return (
    <Box className='-mx-4 flex gap-2.5 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden'>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type='button'
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={cx(
              'flex shrink-0 items-center gap-2 rounded-full border px-4 font-medium transition-colors',
              SIZE_CLASSES[size],
              active
                ? 'border-primary bg-primary text-on-primary'
                : 'border-line bg-surface text-secondary hover:border-line-strong hover:text-default',
            )}
          >
            {option.label}
            <span
              className={cx(
                'min-w-[22px] rounded-full px-1.5 py-0.5 text-center text-xs leading-none',
                active
                  ? 'bg-on-primary/20 text-on-primary'
                  : 'bg-surface-muted text-secondary',
              )}
            >
              {option.count}
            </span>
          </button>
        );
      })}
    </Box>
  );
}

export default FilterPills;
