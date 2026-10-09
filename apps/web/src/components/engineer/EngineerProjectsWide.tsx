import { Box, SegmentedControl } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import {
  DpPagination,
  DpTable,
  EmptyState,
  IconTile,
  ItemCell,
  MasterDetail,
  SearchInput,
  SelectList,
  StatusPill,
} from '@/components/common';
import {
  ENGINEER_PHASE_COUNT,
  ENGINEER_PROJECT_FILTERS,
  ENGINEER_TEXT,
  PHASE_LABELS,
} from '@/config';
import { useEngineerProjectsList, useOpenParam, usePagination } from '@/hooks';
import {
  EngineerProjectStatus,
  type IEngineerProject,
  type TableHeader,
} from '@/interfaces';
import { engineerProjectLine, engineerStatusLook, phasesDone } from '@/utils';
import EngineerProjectDetail from './EngineerProjectDetail';
import PhaseProgress from './PhaseProgress';
import ProjectNextStep from './ProjectNextStep';

type EngineerProjectsWideProps = {
  projects: IEngineerProject[];
  list: ReturnType<typeof useEngineerProjectsList>;
};

/** "Faza 6/7 · Kyçja": the list's short phase line (no "(KEDS)"). */
const shortPhase = (p: IEngineerProject) =>
  p.finished
    ? `Të ${ENGINEER_PHASE_COUNT} fazat të kryera`
    : `Faza ${phasesDone(p) + 1}/${ENGINEER_PHASE_COUNT} · ${PHASE_LABELS[
        p.phase
      ].replace(/\s*\(.*\)$/, '')}`;

const isLate = (p: IEngineerProject) => p.status === EngineerProjectStatus.LATE;

const headers: TableHeader<IEngineerProject>[] = [
  {
    key: 'name',
    label: 'Projekti',
    render: (p) => (
      <ItemCell title={p.name} subtitle={engineerProjectLine(p)} />
    ),
  },
  {
    key: 'phase',
    label: 'Faza',
    className: 'w-[260px]',
    render: (p) => <PhaseProgress project={p} late={isLate(p)} compact />,
  },
  {
    key: 'next',
    label: 'Hapi i radhës',
    render: (p) => (
      <Box className='max-w-[360px]'>
        <ProjectNextStep project={p} compact />
      </Box>
    ),
  },
  {
    key: 'status',
    label: 'Statusi',
    render: (p) => <StatusPill look={engineerStatusLook(p)} size='sm' />,
  },
  {
    key: 'open',
    label: '',
    className: 'w-10 text-right',
    render: () => (
      <IconChevronRight size={18} aria-hidden className='text-tertiary' />
    ),
  },
];

/**
 * "Projektet" on a computer (lg and up): a table of the projects, most
 * urgent first; a click opens the project beside a narrow list, its id
 * kept in `?project=`. Phones keep the cards and the full project page.
 */
const EngineerProjectsWide = ({
  projects,
  list,
}: EngineerProjectsWideProps) => {
  const page = usePagination(list.results);
  const [openId, setOpen] = useOpenParam('project');
  const open = projects.find((p) => p.id === openId) ?? null;

  const noMatch = (
    <EmptyState compact>{ENGINEER_TEXT.projectsEmpty}</EmptyState>
  );

  const segments = ENGINEER_PROJECT_FILTERS.map((f) => ({
    value: f.value,
    label: `${f.label} ${list.countOf(f.value)}`,
  }));

  const search = (
    <SearchInput
      value={list.search}
      onChange={list.setSearch}
      placeholder='Kërko projektin…'
      label='Kërko projektin'
      className={open ? 'w-full' : 'w-full sm:w-72'}
    />
  );

  const filter = (
    <SegmentedControl
      size={open ? 'xs' : 'sm'}
      radius='xl'
      fullWidth={Boolean(open)}
      aria-label='Filtro projektet'
      data={segments}
      value={list.filter}
      onChange={list.setFilter}
    />
  );

  return (
    <MasterDetail
      detail={
        open && (
          <EngineerProjectDetail
            key={open.id}
            project={open}
            onClose={() => setOpen(null)}
          />
        )
      }
      listTitle='Projekti'
      filters={
        <>
          {search}
          {filter}
        </>
      }
      listFooter={<DpPagination pagination={page} compact />}
      list={
        <SelectList
          items={page.pageItems}
          getKey={(p) => p.id}
          selectedKey={openId}
          onSelect={setOpen}
          empty={noMatch}
          row={(p) => {
            const look = engineerStatusLook(p);
            return {
              media: <IconTile icon={look.icon} tone={look.tone} size='sm' />,
              title: p.name,
              subtitle: shortPhase(p),
              status: { label: look.label, tone: look.tone },
            };
          }}
        />
      }
    >
      <Box className='flex flex-col gap-4'>
        {/* Straight on the page, no card: filters left, search right. */}
        <Box className='flex flex-wrap items-center justify-between gap-3'>
          {filter}
          {search}
        </Box>
        {list.results.length === 0 ? (
          noMatch
        ) : (
          <DpTable
            headers={headers}
            data={page.pageItems}
            getRowKey={(p) => p.id}
            minWidth={900}
            onRowClick={(p) => setOpen(p.id)}
            rowLabel={(p) => `Hap ${p.name}`}
          />
        )}
        <DpPagination pagination={page} />
      </Box>
    </MasterDetail>
  );
};

export default EngineerProjectsWide;
