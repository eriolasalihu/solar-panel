import { Box, Text } from '@mantine/core';
import { FilterPills, LoadState, Panel } from '@/components/common';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectBoard } from '@/hooks';
import { pluralize } from '@/utils';
import BoardColumnView from './BoardColumnView';
import BoardFilters from './BoardFilters';
import StatusLegend from './StatusLegend';

/**
 * "Tabela": the projects in five columns, from request to warranty. Wide
 * screens show the columns side by side; a phone shows one at a time.
 * A project moves on from its profile ("Kalo te faza tjetër").
 */
const ProjectsBoardTab = () => {
  const board = useProjectBoard();
  const active = board.columns.find((c) => c.column === board.activeColumn);

  return (
    <Box className='flex flex-col gap-5'>
      <BoardFilters
        query={board.query}
        onQueryChange={board.setQuery}
        show={board.show}
        onToggleShow={board.toggleShow}
      />
      <LoadState
        loading={board.loading}
        rows={3}
        error={board.failed ? PROJECT_LOAD_ERRORS.projects : null}
        empty={
          board.total === 0 &&
          `Ende nuk ka projekte. Shtypni «${PROJECT_ACTIONS.newProject}» për të shtuar të parin.`
        }
      >
        {board.shown < board.total && (
          <Text aria-live='polite' className='text-base text-secondary'>
            Po shfaqen {board.shown} nga{' '}
            {pluralize(board.total, 'projekt', 'projekte')}.
          </Text>
        )}
        {/* Phone: one column at a time. */}
        <Box className='flex flex-col gap-3 md:hidden'>
          <Box role='group' aria-label='Zgjidhni kolonën'>
            <FilterPills
              size='lg'
              options={board.columns.map((c) => ({
                value: c.column,
                label: c.label,
                count: c.projects.length,
              }))}
              value={board.activeColumn}
              onChange={board.setActiveColumn}
            />
          </Box>
          {active && (
            <BoardColumnView
              label={active.label}
              projects={active.projects}
              showHeader={false}
            />
          )}
        </Box>
        {/* Tablet and up: side by side, scrolling sideways if needed. */}
        <Box className='hidden gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-[repeat(5,minmax(250px,1fr))]'>
          {board.columns.map((c) => (
            <BoardColumnView
              key={c.column}
              label={c.label}
              projects={c.projects}
            />
          ))}
        </Box>
      </LoadState>
      <Panel title='Si lexohet tabela'>
        <StatusLegend />
      </Panel>
    </Box>
  );
};

export default ProjectsBoardTab;
