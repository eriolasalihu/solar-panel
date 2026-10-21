import { Box, SegmentedControl } from '@mantine/core';

type FilterPillsProps<T extends string> = {
  options: { value: T; label: string; count: number }[];
  value: T;
  onChange: (value: T) => void;
  /** 'lg': taller, for phone-first screens. */
  size?: 'md' | 'lg';
};

/**
 * The filter row above a list: the app's one switch look (the theme's
 * SegmentedControl, as "Të hapura 1 / Të zgjidhura 1"), each option with
 * its count. Scrolls sideways on phones instead of squeezing.
 */
function FilterPills<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
}: FilterPillsProps<T>) {
  return (
    <Box className='-mx-4 max-w-[calc(100%+2rem)] overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:max-w-full lg:px-0 [&::-webkit-scrollbar]:hidden'>
      <SegmentedControl
        size={size === 'lg' ? 'md' : undefined}
        value={value}
        onChange={(next) => onChange(next as T)}
        data={options.map((option) => ({
          value: option.value,
          label: (
            <span className='whitespace-nowrap'>
              {option.label}{' '}
              <span className='tabular-nums'>{option.count}</span>
            </span>
          ),
        }))}
      />
    </Box>
  );
}

export default FilterPills;
