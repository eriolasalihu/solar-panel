import { Box, Text, UnstyledButton } from '@mantine/core';
import type { ReactNode } from 'react';
import { TONE_TEXT_CLASSES, type Tone } from '@/config';
import { cx } from '@/components/common';

export type SelectListRow = {
  /** A photo or icon tile, 32–40px. */
  media?: ReactNode;
  title: string;
  subtitle?: ReactNode;
  /** The number on the right, e.g. "468 copë". */
  value?: ReactNode;
  /** A status word under the value, in its tone. */
  status?: { label: string; tone: Tone };
};

type SelectListProps<T> = {
  items: T[];
  getKey: (item: T) => number;
  selectedKey: number | null;
  onSelect: (key: number) => void;
  row: (item: T) => SelectListRow;
  /** Shown instead of the list when it is empty. */
  empty?: ReactNode;
};

/**
 * The narrow list in a MasterDetail: one two-line row per item (media,
 * title, subtitle, a value and a status on the right). The open item is
 * tinted and its title takes the brand colour.
 */
function SelectList<T>({
  items,
  getKey,
  selectedKey,
  onSelect,
  row,
  empty,
}: SelectListProps<T>) {
  if (items.length === 0 && empty) return <Box p='md'>{empty}</Box>;
  return (
    <Box component='ul' className='flex flex-col'>
      {items.map((item) => {
        const key = getKey(item);
        const selected = key === selectedKey;
        const r = row(item);
        return (
          <Box component='li' key={key}>
            <UnstyledButton
              onClick={() => onSelect(key)}
              aria-current={selected ? 'true' : undefined}
              className={cx(
                'flex w-full items-center gap-3 border-b border-line px-4 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
                selected ? 'bg-surface-muted' : 'hover:bg-surface-muted/60',
              )}
            >
              {r.media && <Box className='shrink-0'>{r.media}</Box>}
              <Box className='min-w-0 flex-1'>
                <Text
                  className={cx(
                    'truncate text-sm font-semibold',
                    selected ? 'text-primary-fg' : 'text-default',
                  )}
                >
                  {r.title}
                </Text>
                {r.subtitle && (
                  <Text className='truncate text-xs text-secondary'>
                    {r.subtitle}
                  </Text>
                )}
              </Box>
              {(r.value || r.status) && (
                <Box className='shrink-0 text-right'>
                  {r.value && (
                    <Text className='text-sm font-semibold tabular-nums text-default'>
                      {r.value}
                    </Text>
                  )}
                  {r.status && (
                    <Text
                      className={cx(
                        'text-xs font-semibold',
                        TONE_TEXT_CLASSES[r.status.tone],
                      )}
                    >
                      {r.status.label}
                    </Text>
                  )}
                </Box>
              )}
            </UnstyledButton>
          </Box>
        );
      })}
    </Box>
  );
}

export default SelectList;
