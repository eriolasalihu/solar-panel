import { Box, SegmentedControl, TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useEngineerProjects } from '@/api/queries';
import { DpPageHeader, LoadState } from '@/components/common';
import { EngineerProjectCard } from '@/components/engineer';
import {
  ENGINEER_LOAD_ERRORS,
  ENGINEER_PROJECT_FILTERS,
  ENGINEER_TEXT,
} from '@/config';
import { useEngineerProjectsList } from '@/hooks';

// "Projektet": search, three filters and a card per project with its
// 7-phase bar.
const EngineerProjectsPage = () => {
  const { data: projects = [], isLoading, isError } = useEngineerProjects();
  const list = useEngineerProjectsList(projects);

  return (
    <>
      <DpPageHeader title='Projektet' className='mb-6' />
      <TextInput
        size='md'
        type='search'
        aria-label='Kërko projektin'
        placeholder='Kërko projektin…'
        leftSection={<IconSearch size={20} aria-hidden />}
        value={list.search}
        onChange={(e) => list.setSearch(e.currentTarget.value)}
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
