import { Box, SegmentedControl } from '@mantine/core';
import {
  IconBriefcaseOff,
  IconLayoutKanban,
  IconList,
} from '@tabler/icons-react';
import {
  ActiveFilters,
  EmptyState,
  FilterPills,
  LoadState,
} from '@/components/common';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectBoard, type BoardView } from '@/hooks';
import { pluralize } from '@/utils';
import BoardColumnView from './BoardColumnView';
import ManagerAvatars from './ManagerAvatars';
import ProjectsOverviewList from './ProjectsOverviewList';

/**
 * "Projektet": the projects in five columns, from request to warranty.
 * Tabelë/Listë with the filters that are on beside it (the buttons sit in
 * the page header: ProjectsBoardActions), then
 * the muted lanes of compact cards: side by side on wide screens, one at
 * a time on a phone. A project moves on from its profile ("Kalo te faza
 * tjetër"). "Listë" (the default)
 * shows the same filtered projects as one table instead of columns.
 */

const VIEW_OPTIONS = [
  {
    value: 'board',
    label: (
      <Box className='flex items-center gap-1.5'>
        <IconLayoutKanban size={16} aria-hidden />
        Tabelë
      </Box>
    ),
  },
  {
    value: 'list',
    label: (
      <Box className='flex items-center gap-1.5'>
        <IconList size={16} aria-hidden />
        Listë
      </Box>
    ),
  },
];
const ProjectsBoardTab = () => {
  const board = useProjectBoard();
  const active = board.columns.find((c) => c.column === board.activeColumn);
  const shownProjects = board.columns.flatMap((c) => c.projects);

  return (
    <Box className='flex flex-col gap-3'>
      <Box className='flex flex-wrap items-center gap-x-3 gap-y-2'>
        <SegmentedControl
          aria-label='Pamja'
          data={VIEW_OPTIONS}
          value={board.view}
          onChange={(value) => board.setView(value as BoardView)}
        />
        <ManagerAvatars
          options={board.options.manager}
          value={board.filters.manager}
          onChange={board.setManager}
        />
        <Box className='min-w-0 flex-1'>
          <ActiveFilters
            chips={board.chips}
            onReset={board.reset}
            summary={
              !board.loading &&
              `Po shfaqen ${board.shown} nga ${pluralize(board.total, 'projekt', 'projekte')}.`
            }
          />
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
        {board.view === 'list' ? (
          <ProjectsOverviewList projects={shownProjects} />
        ) : (
          <>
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
          </>
        )}
      </LoadState>
    </Box>
  );
};

export default ProjectsBoardTab;
