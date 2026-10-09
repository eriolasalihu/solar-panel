import { Box } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import type { BoardShow } from '@/hooks';
import { SearchInput } from '@/components/common';

type BoardFiltersProps = {
  query: string;
  onQueryChange: (query: string) => void;
  show: BoardShow;
  onToggleShow: (show: Exclude<BoardShow, 'all'>) => void;
};

const CHIPS: { value: Exclude<BoardShow, 'all'>; label: string }[] = [
  { value: 'late', label: 'Vetëm me vonesë' },
  { value: 'waiting', label: 'Vetëm në pritje' },
];

/**
 * The board's toolbar, on the left: the search box and the "Vetëm me
 * vonesë / në pritje" toggle chips, in the admin's small size.
 */
const BoardFilters = ({
  query,
  onQueryChange,
  show,
  onToggleShow,
}: BoardFiltersProps) => (
  <Box className='flex flex-col gap-2 sm:flex-row sm:items-center'>
    <SearchInput
      value={query}
      onChange={onQueryChange}
      placeholder='Kërko: emri, klienti, qyteti…'
      label='Kërko projektin'
      className='sm:w-80'
    />
    <Box className='flex flex-wrap gap-2'>
      {CHIPS.map((chip) => {
        const active = show === chip.value;
        return (
          <button
            key={chip.value}
            type='button'
            aria-pressed={active}
            onClick={() => onToggleShow(chip.value)}
            className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
              active
                ? 'border-primary bg-primary text-on-primary'
                : 'border-line bg-surface text-secondary hover:border-line-strong hover:text-default'
            }`}
          >
            {active && <IconCheck size={16} aria-hidden />}
            {chip.label}
          </button>
        );
      })}
    </Box>
  </Box>
);

export default BoardFilters;
