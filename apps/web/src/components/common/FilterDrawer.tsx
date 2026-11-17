import { Box, Button, CloseButton, Drawer, Text } from '@mantine/core';
import { IconFilter, IconX } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useIsMobile } from '@/hooks';
import { cx } from '@/components/common';

type FilterDrawerProps = {
  opened: boolean;
  onClose: () => void;
  /** How many filters are on, for "Pastro (2)". */
  activeCount: number;
  onReset: () => void;
  /** The button at the bottom: "Shfaq 12 projekte". */
  resultLabel: string;
  title?: string;
  children: ReactNode;
};

/**
 * The filters of a list, out of the way until asked for (as in DP-Admin):
 * a panel on the right on a computer, a sheet from the bottom on a phone.
 * The list changes at once; the button at the bottom says how many are
 * shown and closes it.
 */
export const FilterDrawer = ({
  opened,
  onClose,
  activeCount,
  onReset,
  resultLabel,
  title = 'Filtrat',
  children,
}: FilterDrawerProps) => {
  const phone = useIsMobile();
  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position={phone ? 'bottom' : 'right'}
      size={phone ? 'auto' : 380}
      radius={phone ? 'lg' : 0}
      overlayProps={{ backgroundOpacity: phone ? 0.4 : 0.15 }}
      withCloseButton={false}
      padding={0}
      classNames={{
        content: cx('flex flex-col', phone && 'max-h-[88dvh]'),
        body: 'flex min-h-0 flex-1 flex-col',
      }}
    >
      {phone && (
        <span
          aria-hidden
          className='mx-auto mt-2 block h-1 w-10 rounded-full bg-line-strong'
        />
      )}
      <Box className='flex items-center justify-between gap-2 border-b border-line px-5 py-3.5'>
        <Text className='flex items-center gap-2 text-base font-semibold text-default'>
          <IconFilter size={18} aria-hidden />
          {title}
        </Text>
        <Box className='flex items-center gap-1'>
          {activeCount > 0 && (
            <Button variant='subtle' size='compact-sm' onClick={onReset}>
              Pastro ({activeCount})
            </Button>
          )}
          <CloseButton aria-label='Mbyll filtrat' onClick={onClose} />
        </Box>
      </Box>
      <Box className='flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 py-5'>
        {children}
      </Box>
      <Box className='border-t border-line px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'>
        <Button fullWidth size='md' onClick={onClose}>
          {resultLabel}
        </Button>
      </Box>
    </Drawer>
  );
};

/** A group in the filter panel: a small caps label over its options. */
export const FilterSection = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <Box component='section' aria-label={label}>
    <Text className='mb-2 text-[11px] font-semibold uppercase tracking-wider text-secondary'>
      {label}
    </Text>
    {children}
  </Box>
);

type ChoiceOption<T extends string> = {
  value: T;
  label: string;
  count?: number;
};

/**
 * Pills to pick from, several at once; none picked means all. The picked
 * ones are filled; each shows how many it would find.
 */
export function FilterChoices<T extends string>({
  options,
  value,
  onChange,
}: {
  options: ChoiceOption<T>[];
  value: T[];
  onChange: (value: T[]) => void;
}) {
  const toggle = (option: T) =>
    onChange(
      value.includes(option)
        ? value.filter((v) => v !== option)
        : [...value, option],
    );
  return (
    <Box className='flex flex-wrap gap-2'>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type='button'
            aria-pressed={on}
            onClick={() => toggle(o.value)}
            className={cx(
              'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors',
              on
                ? 'bg-primary text-on-primary'
                : 'bg-surface text-default ring-1 ring-line hover:bg-surface-hover',
            )}
          >
            {o.label}
            {o.count != null && (
              <span
                className={cx(
                  'tabular-nums',
                  on ? 'opacity-80' : 'text-tertiary',
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </Box>
  );
}

/**
 * The filters that are on, as chips above the list, each with its ×, and
 * "Pastro të gjitha". Nothing when no filter is on.
 */
export const ActiveFilters = ({
  chips,
  onReset,
  summary,
}: {
  chips: { key: string; label: string; onRemove: () => void }[];
  onReset: () => void;
  summary?: ReactNode;
}) => {
  if (chips.length === 0) return null;
  return (
    <Box className='flex flex-wrap items-center gap-2'>
      {chips.map((c) => (
        <span
          key={c.key}
          className='inline-flex items-center gap-1 rounded-full bg-primary-soft py-1 pl-3 pr-1 text-sm font-medium text-primary-fg'
        >
          {c.label}
          <button
            type='button'
            aria-label={`Hiq filtrin ${c.label}`}
            onClick={c.onRemove}
            className='flex h-6 w-6 items-center justify-center rounded-full hover:bg-surface/60'
          >
            <IconX size={14} aria-hidden />
          </button>
        </span>
      ))}
      <Button
        variant='subtle'
        size='compact-sm'
        color='neutral'
        onClick={onReset}
      >
        Pastro të gjitha
      </Button>
      {summary && (
        <Text aria-live='polite' className='text-xs text-secondary sm:ml-auto'>
          {summary}
        </Text>
      )}
    </Box>
  );
};
