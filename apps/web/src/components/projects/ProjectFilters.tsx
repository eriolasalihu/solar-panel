import { useDebouncedCallback } from '@mantine/hooks';
import { useState } from 'react';
import {
  FilterChoices,
  FilterDrawer,
  FilterSection,
  SearchInput,
} from '@/components/common';
import type { useProjectBoard } from '@/hooks';
import { pluralize } from '@/utils';

type Board = ReturnType<typeof useProjectBoard>;

/**
 * The search box: it answers each key at once, and the board (kept in the
 * URL) follows a moment after typing stops, not on every key.
 */
export const ProjectSearch = ({ board }: { board: Board }) => {
  const [text, setText] = useState(board.filters.q);
  const [seen, setSeen] = useState(board.filters.q);
  // "Pastro" or a link changed the search: show that.
  if (board.filters.q !== seen) {
    setSeen(board.filters.q);
    setText(board.filters.q);
  }
  const commit = useDebouncedCallback((q: string) => {
    setSeen(q);
    board.setQuery(q);
  }, 250);
  return (
    <SearchInput
      value={text}
      onChange={(q) => {
        setText(q);
        commit(q);
      }}
      placeholder='Emri, klienti, kodi, qyteti…'
      label='Kërko projektin'
      className='w-full'
    />
  );
};

/**
 * "Filtro" on Projektet: the search and every filter in one panel (on the
 * right, a sheet on a phone). Each option shows how many it would find;
 * the board behind changes at once.
 */
const ProjectFilters = ({
  board,
  opened,
  onClose,
}: {
  board: Board;
  opened: boolean;
  onClose: () => void;
}) => (
  <FilterDrawer
    opened={opened}
    onClose={onClose}
    title='Filtro projektet'
    activeCount={board.activeCount}
    onReset={board.reset}
    resultLabel={`Shfaq ${pluralize(board.shown, 'projekt', 'projekte')}`}
  >
    <FilterSection label='Kërko'>
      <ProjectSearch board={board} />
    </FilterSection>
    {(board.options.mine > 0 || board.filters.mine) && (
      <FilterSection label='Fazat dhe përgjegjësit'>
        <FilterChoices
          options={[
            { value: 'mine', label: 'Fazat e mia', count: board.options.mine },
          ]}
          value={board.filters.mine ? ['mine'] : []}
          onChange={(v) => board.setMine(v.includes('mine'))}
        />
      </FilterSection>
    )}
    <FilterSection label='Gjendja'>
      <FilterChoices
        options={board.options.status}
        value={board.filters.status}
        onChange={board.setStatus}
      />
    </FilterSection>
    <FilterSection label='Faza'>
      <FilterChoices
        options={board.options.stage}
        value={board.filters.stage}
        onChange={board.setStage}
      />
    </FilterSection>
    {board.options.manager.length > 1 && (
      <FilterSection label='Përgjegjësi'>
        <FilterChoices
          options={board.options.manager}
          value={board.filters.manager}
          onChange={board.setManager}
        />
      </FilterSection>
    )}
    {board.options.city.length > 1 && (
      <FilterSection label='Qyteti'>
        <FilterChoices
          options={board.options.city}
          value={board.filters.city}
          onChange={board.setCity}
        />
      </FilterSection>
    )}
    {board.options.site.length > 1 && (
      <FilterSection label='Lloji i objektit'>
        <FilterChoices
          options={board.options.site}
          value={board.filters.site}
          onChange={board.setSite}
        />
      </FilterSection>
    )}
  </FilterDrawer>
);

export default ProjectFilters;
