import { Box, Text } from '@mantine/core';
import { IconBriefcaseOff } from '@tabler/icons-react';
import {
  ActiveFilters,
  EmptyState,
  FilterPills,
  LoadState,
} from '@/components/common';
import { cx } from '@/components/common/cx';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectBoard } from '@/hooks';
import type { IProjectListItem, ProjectStatus } from '@/interfaces';
import { formatKw, pluralize } from '@/utils';
import BoardColumnView, { EmptyColumn } from './BoardColumnView';
import ProjectCard from './ProjectCard';
import { ProjectSearch } from './ProjectFilters';
import ProjectsOverviewList from './ProjectsOverviewList';

/** A column's power, or null when none of its projects has one. */
const powerOf = (projects: IProjectListItem[]) =>
  projects.some((p) => p.capacityKw != null)
    ? formatKw(projects.reduce((sum, p) => sum + (p.capacityKw ?? 0), 0))
    : null;

/** "1. Kërkesa & vizita" → "1 · Kërkesa": a column's name on a small tile. */
const shortLabel = (label: string) =>
  label.split(' & ')[0]!.replace('. ', ' · ');

/**
 * "Projektet": the projects in five columns, from request to warranty.
 * Tabelë/Listë and who leads sit beside the tabs (ProjectsViewControls),
 * the buttons in the page header (ProjectsBoardActions). Here: the
 * filters that are on, then the muted lanes of cards: side by side on
 * wide screens, one at a time on a phone (picked from a row of tiles). A
 * project moves on from its profile ("Kalo te faza tjetër"). "Listë"
 * (the default) shows the same filtered projects as one table, cards on a
 * phone, where the search and the status pills sit right above the list.
 */
const ProjectsBoardTab = () => {
  const board = useProjectBoard();
  const active = board.columns.find((c) => c.column === board.activeColumn);
  const shownProjects = board.columns.flatMap((c) => c.projects);

  // The status pills of a phone's list: "Të gjitha" and each status that
  // has projects. They drive the same filter as "Filtro".
  const statusPills: { value: string; label: string; count: number }[] = [
    {
      value: 'all',
      label: 'Të gjitha',
      count: board.options.status.reduce((sum, o) => sum + o.count, 0),
    },
    ...board.options.status,
  ];
  const picked = board.filters.status;
  const activeLate = active
    ? active.projects.filter((p) => p.daysLate > 0).length
    : 0;

  return (
    <Box className='flex flex-col gap-3'>
      {/* Phone: the search on the page itself, not only inside "Filtro". */}
      <Box className='md:hidden'>
        <ProjectSearch board={board} />
      </Box>
      {board.view === 'list' && board.total > 0 && (
        <Box className='md:hidden' role='group' aria-label='Gjendja'>
          <FilterPills
            options={statusPills}
            value={
              picked.length === 0
                ? 'all'
                : picked.length === 1
                  ? picked[0]!
                  : ''
            }
            onChange={(value) =>
              board.setStatus(value === 'all' ? [] : [value as ProjectStatus])
            }
          />
        </Box>
      )}
      <ActiveFilters
        chips={board.chips}
        onReset={board.reset}
        summary={
          !board.loading &&
          `Po shfaqen ${board.shown} nga ${pluralize(board.total, 'projekt', 'projekte')}.`
        }
      />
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
            {/* Phone: one column at a time, picked from a row of tiles. */}
            <Box className='flex flex-col gap-3.5 md:hidden'>
              <Box
                role='group'
                aria-label='Zgjidhni kolonën'
                className='-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
              >
                {board.columns.map((c) => {
                  const on = c.column === board.activeColumn;
                  const power = powerOf(c.projects);
                  return (
                    <button
                      key={c.column}
                      type='button'
                      aria-pressed={on}
                      aria-label={`${c.label}: ${c.projects.length}`}
                      onClick={() => board.setActiveColumn(c.column)}
                      className={cx(
                        'flex min-h-[56px] min-w-[112px] shrink-0 flex-col justify-center rounded-tile px-3.5 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                        on
                          ? 'bg-navy text-on-navy'
                          : 'bg-surface text-default shadow-card dark:ring-1 dark:ring-line',
                      )}
                    >
                      <span className='whitespace-nowrap text-sm font-bold'>
                        {shortLabel(c.label)}
                      </span>
                      <span
                        className={cx(
                          'whitespace-nowrap text-caption tabular-nums',
                          !on && 'text-secondary',
                        )}
                      >
                        {[c.projects.length, power]
                          .filter(Boolean)
                          .join(' · ') || '0'}
                      </span>
                    </button>
                  );
                })}
              </Box>
              {active && (
                <Box
                  component='section'
                  aria-label={`${active.label}: ${active.projects.length}`}
                  className='flex flex-col gap-2.5'
                >
                  <Box>
                    <Text component='h3' className='text-title text-default'>
                      {active.label}
                    </Text>
                    <Text className='text-sub tabular-nums text-secondary'>
                      {[
                        pluralize(
                          active.projects.length,
                          'projekt',
                          'projekte',
                        ),
                        powerOf(active.projects),
                        activeLate > 0 && `${activeLate} me vonesë`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </Box>
                  {active.projects.length === 0 ? (
                    <EmptyColumn />
                  ) : (
                    active.projects.map((project) => (
                      <ProjectCard key={project.id} project={project} />
                    ))
                  )}
                </Box>
              )}
            </Box>
            {/* Tablet and up: side by side, scrolling sideways if needed. */}
            <Box className='hidden items-start gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-[repeat(5,minmax(288px,1fr))]'>
              {board.columns.map((c, index) => (
                <BoardColumnView
                  key={c.column}
                  label={c.label}
                  projects={c.projects}
                  index={index}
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
