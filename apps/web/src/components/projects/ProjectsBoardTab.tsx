import { Box, Button, Popover, Text } from '@mantine/core';
import { IconBriefcaseOff, IconInfoCircle } from '@tabler/icons-react';
import { EmptyState, FilterPills, LoadState } from '@/components/common';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectBoard } from '@/hooks';
import { pluralize } from '@/utils';
import BoardColumnView from './BoardColumnView';
import BoardFilters from './BoardFilters';
import StatusLegend from './StatusLegend';

/**
 * "Tabela": the projects in five columns, from request to warranty. A
 * toolbar on top (search and chips left, the "x nga y" count right), then
 * the muted lanes of compact cards: side by side on wide screens, one at
 * a time on a phone. A project moves on from its profile ("Kalo te faza
 * tjetër"). The status legend opens from "Si lexohet tabela".
 */
const ProjectsBoardTab = () => {
  const board = useProjectBoard();
  const active = board.columns.find((c) => c.column === board.activeColumn);

  return (
    <Box className='flex flex-col gap-4'>
      <Box className='flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between'>
        <BoardFilters
          query={board.query}
          onQueryChange={board.setQuery}
          show={board.show}
          onToggleShow={board.toggleShow}
        />
        <Box className='flex items-center gap-3'>
          {!board.loading && board.shown < board.total && (
            <Text aria-live='polite' className='text-xs text-secondary'>
              Po shfaqen {board.shown} nga{' '}
              {pluralize(board.total, 'projekt', 'projekte')}.
            </Text>
          )}
          {/* The legend, on demand instead of a panel under the board. */}
          <Popover position='bottom-end' width={360} shadow='md' withArrow>
            <Popover.Target>
              <Button
                size='xs'
                variant='default'
                leftSection={<IconInfoCircle size={14} aria-hidden />}
              >
                Si lexohet tabela
              </Button>
            </Popover.Target>
            <Popover.Dropdown className='max-w-[calc(100vw-32px)]'>
              <StatusLegend />
            </Popover.Dropdown>
          </Popover>
        </Box>
      </Box>
      <LoadState
        loading={board.loading}
        rows={3}
        error={board.failed ? PROJECT_LOAD_ERRORS.projects : null}
        empty={
          board.total === 0 && (
            <EmptyState icon={IconBriefcaseOff} compact>
              {`Ende nuk ka projekte. Shtypni «${PROJECT_ACTIONS.newProject}» për të shtuar të parin.`}
            </EmptyState>
          )
        }
      >
        {/* Phone: one column at a time. */}
        <Box className='flex flex-col gap-3 md:hidden'>
          <Box role='group' aria-label='Zgjidhni kolonën'>
            <FilterPills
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
        <Box className='hidden gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-[repeat(5,minmax(230px,1fr))]'>
          {board.columns.map((c) => (
            <BoardColumnView
              key={c.column}
              label={c.label}
              projects={c.projects}
            />
          ))}
        </Box>
      </LoadState>
    </Box>
  );
};

export default ProjectsBoardTab;
