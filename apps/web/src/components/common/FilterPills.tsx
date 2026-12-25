import { Box, SegmentedControl } from '@mantine/core';

type FilterPillsProps<T extends string> = {
  options: { value: T; label: string; count: number }[];
  value: T;
  onChange: (value: T) => void;
  /** 'lg': taller, for phone-first screens. */
  size?: 'md' | 'lg';
  /** Wrap onto a second line instead of scrolling (a narrow column). */
  wrap?: boolean;
  /**
   * 'soft': smaller pills on a light tint with no ring, the picked one
   * navy (inside a white card, e.g. the products' toolbar).
   */
  look?: 'default' | 'soft';
};

// Each option is its own white pill; the picked one is filled with the
// main colour. Still one radio group underneath (SegmentedControl), so the
// keyboard and screen readers work as before.
const PILL_CLASSES = {
  root: '!gap-2.5 !overflow-visible !rounded-none !bg-transparent !p-0',
  indicator: '!hidden',
  control: '!flex-none before:!hidden',
  label:
    '!flex !h-9 items-center !rounded-full bg-control !px-4 !py-0 !text-[13.5px] !font-semibold !text-default ring-1 ring-inset ring-control-line transition-colors hover:bg-surface-hover max-md:!h-10 data-[active]:!bg-primary data-[active]:!text-on-primary data-[active]:ring-primary',
};
const PILL_LG_CLASSES = {
  ...PILL_CLASSES,
  label: `${PILL_CLASSES.label} max-md:!h-11 max-md:!text-[15px]`,
};

const PILL_SOFT_CLASSES = {
  ...PILL_CLASSES,
  root: '!gap-2 !overflow-visible !rounded-none !bg-transparent !p-0',
  label:
    '!flex !h-8 items-center !rounded-full bg-surface-muted !px-3.5 !py-0 !text-[13px] !font-semibold !text-default transition-colors hover:bg-surface-hover max-md:!h-9 data-[active]:!bg-navy data-[active]:!text-on-navy',
};

const pillData = <T extends string>(options: FilterPillsProps<T>['options']) =>
  options.map((option) => ({
    value: option.value,
    label: (
      <span className='whitespace-nowrap'>
        {option.label}{' '}
        <span className='font-medium tabular-nums opacity-70'>
          {option.count}
        </span>
      </span>
    ),
  }));

/**
 * The filter row above a list ("Të gjitha 9 / Panel 2 / …"): one pill per
 * option with its count, the picked one filled. Scrolls sideways on
 * phones instead of squeezing.
 */
function FilterPills<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  wrap = false,
  look = 'default',
}: FilterPillsProps<T>) {
  const classes =
    look === 'soft'
      ? PILL_SOFT_CLASSES
      : size === 'lg'
        ? PILL_LG_CLASSES
        : PILL_CLASSES;
  if (wrap) {
    return (
      <SegmentedControl
        size={size === 'lg' ? 'md' : undefined}
        classNames={{ ...classes, root: `${classes.root} !flex-wrap !gap-y-2` }}
        value={value}
        onChange={(next) => onChange(next as T)}
        data={pillData(options)}
      />
    );
  }
  return (
    <Box className='-mx-4 max-w-[calc(100%+2rem)] overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:max-w-full lg:px-0 [&::-webkit-scrollbar]:hidden'>
      <SegmentedControl
        size={size === 'lg' ? 'md' : undefined}
        classNames={classes}
        value={value}
        onChange={(next) => onChange(next as T)}
        data={pillData(options)}
      />
    </Box>
  );
}

export default FilterPills;
