import { Box, Checkbox, Text } from '@mantine/core';
import { formatDayLabel } from '@/utils';

export type TickItem = {
  key: string;
  /** '3.2' for a sub-phase; none for a check. */
  code?: string;
  title: string;
  description?: string;
  done: boolean;
  doneAt: string | null;
  doneBy: { fullName: string } | null;
};

type TickListProps = {
  items: TickItem[];
  onToggle: (item: TickItem, done: boolean) => void;
  /** The item being saved. */
  busyKey?: string | null;
  readOnly?: boolean;
};

/**
 * Sub-phases or Rroni's checks: a big tick per row, the code, the title,
 * the explanation, and who ticked it when.
 */
const TickList = ({ items, onToggle, busyKey, readOnly }: TickListProps) => (
  <Box
    component='ul'
    className='divide-y divide-line overflow-hidden rounded-xl bg-surface ring-1 ring-line'
  >
    {items.map((item) => (
      <Box component='li' key={item.key} className='flex gap-3 px-4 py-3'>
        <Checkbox
          size='lg'
          radius='md'
          mt={2}
          checked={item.done}
          disabled={readOnly || busyKey === item.key}
          onChange={(e) => onToggle(item, e.currentTarget.checked)}
          aria-label={`${item.code ? `${item.code} ` : ''}${item.title}`}
          color='success'
        />
        <Box className='min-w-0 flex-1'>
          <Text
            className={`text-base font-semibold leading-snug ${
              item.done ? 'text-secondary' : 'text-default'
            }`}
          >
            {item.code && (
              <span className='mr-1.5 font-mono text-sm tabular-nums text-secondary'>
                {item.code}
              </span>
            )}
            {item.title}
          </Text>
          {/* Done: the how-to is no longer needed, the who and when is. */}
          {item.description && !item.done && (
            <Text className='mt-0.5 text-sm text-secondary'>
              {item.description}
            </Text>
          )}
          {item.done && item.doneAt && (
            <Text className='mt-1 text-[13px] text-success-fg'>
              U krye {formatDayLabel(item.doneAt, { time: true })}
              {item.doneBy ? ` · ${item.doneBy.fullName}` : ''}
            </Text>
          )}
        </Box>
      </Box>
    ))}
  </Box>
);

export default TickList;
