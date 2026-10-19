import {
  Box,
  Button,
  CloseButton,
  Loader,
  SegmentedControl,
  Text,
} from '@mantine/core';
import { useDebouncedValue, useIntersection } from '@mantine/hooks';
import { useEffect, useState } from 'react';
import { useProjectFieldReports } from '@/api/queries';
import {
  EmptyState,
  ListRow,
  LoadState,
  SearchInput,
  StatusPill,
} from '@/components/common';
import { PhaseSketch } from '@/components/field';
import {
  FIELD_PHASE_SHORT,
  FIELD_REPORT_STATUS_LOOKS,
  FIELD_TEXT,
  fieldPhaseNumber,
} from '@/config';
import {
  FieldReportStatus,
  type FieldPhaseKey,
  type FieldReport,
} from '@/interfaces';
import { fieldAuthorText, formatDayLabel } from '@/utils';

type Show = 'all' | FieldReportStatus;

const SHOW: { value: Show; label: string }[] = [
  { value: 'all', label: 'Të gjitha' },
  { value: FieldReportStatus.SUBMITTED, label: 'Për shqyrtim' },
  { value: FieldReportStatus.RETURNED, label: 'Të kthyera' },
  { value: FieldReportStatus.APPROVED, label: 'Të pranuara' },
];

/**
 * A project's reports ("Raportet"), every one of them: a search (what was
 * done, problems, needs, tomorrow's plan, who reported), a switch by state
 * with the counts from the server, then the reports grouped by day, newest
 * first, 20 at a time. The next page loads by itself when the end of the
 * list comes into view ("Ngarko më shumë" stays as the fallback). A row
 * opens the report.
 */
const ProjectReportsList = ({
  projectId,
  phase = null,
  onClearPhase,
  onOpen,
}: {
  projectId: number;
  /** Only this phase's reports (from "Shiko të gjitha" on a phase). */
  phase?: FieldPhaseKey | null;
  onClearPhase?: () => void;
  onOpen: (report: FieldReport) => void;
}) => {
  const [show, setShow] = useState<Show>('all');
  const [search, setSearch] = useState('');
  const [q] = useDebouncedValue(search.trim(), 300);
  const query = {
    phase: phase ?? undefined,
    status: show === 'all' ? undefined : show,
    q: q || undefined,
  };
  const reports = useProjectFieldReports(projectId, query);
  const { ref: endRef, entry } = useIntersection({ rootMargin: '200px' });

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = reports;
  useEffect(() => {
    if (entry?.isIntersecting && hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [entry?.isIntersecting, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const pages = reports.data?.pages ?? [];
  const items = pages.flatMap((p) => p.items);
  const counts = pages[0]?.counts;

  const days = new Map<string, FieldReport[]>();
  for (const r of items) days.set(r.date, [...(days.get(r.date) ?? []), r]);

  // A project without any report: no search or switch, one sentence.
  if (
    !reports.isLoading &&
    !q &&
    !phase &&
    show === 'all' &&
    counts?.all === 0
  ) {
    return <EmptyState>{FIELD_TEXT.noReportsYet}</EmptyState>;
  }

  return (
    <Box className='flex flex-col gap-4'>
      {phase && (
        <Box className='flex items-center gap-2'>
          <span className='inline-flex items-center gap-1.5 rounded-full bg-primary-soft py-1 pl-3 pr-1 text-sm font-medium text-primary-fg'>
            Vetëm faza {fieldPhaseNumber(phase)} · {FIELD_PHASE_SHORT[phase]}
            {onClearPhase && (
              <CloseButton
                size='sm'
                radius='xl'
                aria-label='Hiq filtrin e fazës'
                onClick={onClearPhase}
              />
            )}
          </span>
        </Box>
      )}
      <Box className='flex flex-col gap-3 sm:flex-row sm:items-center'>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder='Kërko: çka u krye, problemet, personi…'
          label='Kërko raportin'
          className='sm:w-80'
        />
        <Box className='overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
          <SegmentedControl
            aria-label='Cilat raporte'
            value={show}
            onChange={(v) => setShow(v as Show)}
            data={SHOW.map((s) => ({
              value: s.value,
              label: (
                <span className='whitespace-nowrap'>
                  {s.label}{' '}
                  <span className='tabular-nums'>
                    {counts ? counts[s.value] : ''}
                  </span>
                </span>
              ),
            }))}
          />
        </Box>
      </Box>

      <LoadState
        loading={reports.isLoading}
        rows={4}
        error={reports.isError ? FIELD_TEXT.loadError : null}
        empty={
          items.length === 0 && (
            <Text className='text-sm text-secondary'>
              {q
                ? `Asnjë raport nuk përputhet me «${q}».`
                : 'Asnjë raport në këtë gjendje.'}
            </Text>
          )
        }
      >
        <Box className='flex flex-col gap-4'>
          {[...days.entries()].map(([date, list]) => (
            <Box key={date} component='section'>
              <Text className='mb-2 text-xs font-semibold uppercase tracking-wider text-secondary'>
                {formatDayLabel(date)}
              </Text>
              <Box component='ul' className='flex flex-col gap-2'>
                {list.map((r) => (
                  <li key={r.id}>
                    <ListRow
                      leading={<PhaseSketch phase={r.phase} size='icon' />}
                      title={<span className='line-clamp-2'>{r.workDone}</span>}
                      meta={`${FIELD_PHASE_SHORT[r.phase]} · ${fieldAuthorText(r)}`}
                      trailing={
                        <StatusPill
                          look={FIELD_REPORT_STATUS_LOOKS[r.status]}
                          size='sm'
                        />
                      }
                      onClick={() => onOpen(r)}
                    />
                  </li>
                ))}
              </Box>
            </Box>
          ))}

          {/* The end of the list: in view, the next page loads. */}
          <Box ref={endRef} className='flex justify-center py-2'>
            {isFetchingNextPage ? (
              <Loader size='sm' aria-label='Duke ngarkuar' />
            ) : hasNextPage ? (
              <Button variant='default' onClick={() => void fetchNextPage()}>
                Ngarko më shumë
              </Button>
            ) : (
              items.length > 0 && (
                <Text className='text-xs text-secondary'>
                  {counts && show === 'all' && !q
                    ? `Të gjitha ${counts.all} raportet.`
                    : 'Kaq ishin.'}
                </Text>
              )
            )}
          </Box>
        </Box>
      </LoadState>
    </Box>
  );
};

export default ProjectReportsList;
