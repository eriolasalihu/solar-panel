import { Box, SegmentedControl } from '@mantine/core';
import { useEngineerProjects } from '@/api/queries';
import { DpPageHeader, LoadState, SearchInput } from '@/components/common';
import {
  EngineerProjectCard,
  EngineerProjectsWide,
} from '@/components/engineer';
import {
  ENGINEER_LOAD_ERRORS,
  ENGINEER_PROJECT_FILTERS,
  ENGINEER_TEXT,
} from '@/config';
import { useEngineerProjectsList, useIsWide } from '@/hooks';

// "Projektet": search, three filters and a card per project, most urgent
// first (late, then today's): its 7-phase bar, the next step and one button.
// On a computer (lg and up) the same list is a table that opens a project
// beside it (EngineerProjectsWide); a `?project=` on a phone is ignored.
const EngineerProjectsPage = () => {
  const { data: projects = [], isLoading, isError } = useEngineerProjects();
  const list = useEngineerProjectsList(projects);
  const wide = useIsWide();

  if (wide) {
    return (
      <>
        <DpPageHeader title='Projektet' className='mb-4' />
        <LoadState
          loading={isLoading}
          error={isError ? ENGINEER_LOAD_ERRORS.projects : null}
          empty={null}
          rows={4}
        >
          <EngineerProjectsWide projects={projects} list={list} />
        </LoadState>
      </>
    );
  }

  return (
    <>
      <DpPageHeader title='Projektet' className='mb-6' />
      <SearchInput
        value={list.search}
        onChange={list.setSearch}
        placeholder='Kërko projektin…'
        label='Kërko projektin'
        size='lg'
      />
      <SegmentedControl
        fullWidth
        size='md'
        radius='xl'
        className='mb-5 mt-3'
        classNames={{ label: 'min-h-[40px] flex items-center justify-center' }}
        aria-label='Filtro projektet'
        data={ENGINEER_PROJECT_FILTERS.map((f) => ({
          value: f.value,
          label: `${f.label} ${list.countOf(f.value)}`,
        }))}
        value={list.filter}
        onChange={list.setFilter}
      />
      <LoadState
        loading={isLoading}
        error={isError ? ENGINEER_LOAD_ERRORS.projects : null}
        empty={list.results.length === 0 ? ENGINEER_TEXT.projectsEmpty : null}
        rows={4}
      >
        <Box component='ul' className='flex flex-col gap-3'>
          {list.results.map((project) => (
            <li key={project.id}>
              <EngineerProjectCard project={project} />
            </li>
          ))}
        </Box>
      </LoadState>
    </>
  );
};

export default EngineerProjectsPage;
