import { Box, TextInput } from '@mantine/core';
import { IconCheck, IconSearch } from '@tabler/icons-react';
import type { BoardShow } from '@/hooks';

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

/** The search box and the "Vetëm me vonesë / në pritje" chips. */
const BoardFilters = ({
  query,
  onQueryChange,
  show,
  onToggleShow,
}: BoardFiltersProps) => (
  <Box className='flex flex-col gap-3 md:flex-row md:items-center'>
    <TextInput
      size='md'
      type='search'
      className='md:w-96'
      aria-label='Kërko projektin'
      placeholder='Kërko: emri, klienti, qyteti…'
      leftSection={<IconSearch size={20} aria-hidden />}
      value={query}
      onChange={(e) => onQueryChange(e.currentTarget.value)}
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
            className={`flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-base font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
              active
                ? 'border-primary bg-primary text-on-primary'
                : 'border-line-strong bg-surface text-default hover:border-secondary'
            }`}
          >
            {active && <IconCheck size={18} aria-hidden />}
            {chip.label}
          </button>
        );
      })}
    </Box>
  </Box>
);

export default BoardFilters;
