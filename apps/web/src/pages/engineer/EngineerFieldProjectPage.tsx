import { Anchor, Box, Button, SegmentedControl, Text } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Callout,
  DpPageHeader,
  EmptyState,
  ListRow,
  LoadState,
  StatusPill,
} from '@/components/common';
import {
  FieldCalculator,
  LiveBadge,
  PhaseDetail,
  PhaseRail,
  PhaseSchedule,
  PlanEditor,
  ReportDrawer,
  SiteMap,
  StaffReportModal,
} from '@/components/terreni';
import {
  ENGINEER_BUTTON,
  FIELD_PHASE_SHORT,
  FIELD_REPORT_STATUS_LOOKS,
  FIELD_TEXT,
  fieldPct,
} from '@/config';
import {
  useFieldEvents,
  useFieldProjectView,
  type FieldViewTab,
} from '@/hooks';
import type { FieldReport } from '@/interfaces';
import { ROUTE_PATHS, projectPath } from '@/routes/paths';
import { fieldZoneText, formatDayLabel } from '@/utils';

const TABS: { value: FieldViewTab; label: string }[] = [
  { value: 'faza', label: 'Faza' },
  { value: 'harta', label: 'Harta' },
  { value: 'plani', label: 'Plani' },
  { value: 'raportet', label: 'Raportet' },
];

// One project in the field at '/engineer/field/:projectId': the 10 phases
// as a rail of sketches, then the picked phase (progress, sub-phases,
// checks, reports, risks), the site map, the plan (contractor, workers,
// blocks, dates, calculator) or all reports. Live.
const EngineerFieldProjectPage = () => {
  const { live } = useFieldEvents();
  const view = useFieldProjectView();
  const { project, phase, tab } = view;
  const [open, setOpen] = useState<FieldReport | null>(null);
  const [reporting, setReporting] = useState(false);

  const detail = project?.phases.find((p) => p.phase === phase);

  return (
    <>
      <Button
        component={Link}
        to={ROUTE_PATHS.ENGINEER_FIELD}
        size='md'
        mih={44}
        variant='subtle'
        className='-ml-3 mb-2'
        leftSection={<IconArrowLeft size={20} aria-hidden />}
        {...ENGINEER_BUTTON.inkText}
      >
        Terreni
      </Button>
      <LoadState
        loading={view.loading}
        rows={5}
        error={
          !view.valid
            ? 'Ky projekt nuk ekziston. Kthehu te Terreni dhe zgjidh një tjetër.'
            : view.failed
              ? FIELD_TEXT.loadError
              : null
        }
        empty={null}
      >
        {project && view.projectId !== null && (
          <>
            <DpPageHeader
              title={project.title}
              description={
                <>
                  {[project.location, project.contractor?.name]
                    .filter(Boolean)
                    .join(' · ')}{' '}
                  ·{' '}
                  <Anchor
                    component={Link}
                    to={projectPath(project.projectId)}
                    inherit
                  >
                    Profili i projektit
                  </Anchor>
                </>
              }
              aside={
                <Box className='flex flex-col items-end gap-1'>
                  <Text className='text-2xl font-bold tabular-nums text-navy-fg'>
                    {fieldPct(project.fieldPct)}%
                  </Text>
                  <LiveBadge live={live} />
                </Box>
              }
              className='mb-4'
            />

            {!project.plan && (
              <Callout tone='info' title={FIELD_TEXT.noPlan} className='mb-4'>
                Plotëso blloqet, kontraktorin dhe afatet te «Plani».
              </Callout>
            )}

            <PhaseRail
              phases={project.phases}
              current={project.currentPhase}
              selected={phase}
              onSelect={view.setPhase}
            />

            <SegmentedControl
              fullWidth
              size='md'
              mt='md'
              mb='md'
              value={tab}
              onChange={(v) => view.setTab(v as FieldViewTab)}
              data={TABS}
              aria-label='Pamja'
              classNames={{
                root: 'bg-surface-muted ring-1 ring-line',
                label:
                  'min-h-[40px] flex items-center justify-center text-base font-semibold',
              }}
            />

            {tab === 'faza' && detail && (
              <PhaseDetail
                key={detail.phase}
                projectId={project.projectId}
                phase={detail}
                reports={project.reports}
                onOpenReport={setOpen}
                onReport={() => setReporting(true)}
              />
            )}

            {tab === 'harta' && detail && (
              <SiteMap
                projectId={project.projectId}
                blocks={project.plan?.layout.blocks ?? []}
                phase={phase}
                status={detail.status}
              />
            )}

            {tab === 'plani' && (
              <Box className='flex flex-col gap-6'>
                <PlanEditor
                  key={project.plan?.updatedAt ?? 'new'}
                  projectId={project.projectId}
                  plan={project.plan}
                  workers={project.workers}
                />
                <PhaseSchedule
                  key={project.phases
                    .map((p) => `${p.plannedStart}${p.plannedEnd}${p.total}`)
                    .join()}
                  projectId={project.projectId}
                  phases={project.phases}
                />
                <FieldCalculator
                  projectId={project.projectId}
                  plan={project.plan}
                />
              </Box>
            )}

            {tab === 'raportet' &&
              (project.reports.length === 0 ? (
                <EmptyState>{FIELD_TEXT.noReportsYet}</EmptyState>
              ) : (
                <Box component='ul' className='flex flex-col gap-2'>
                  {project.reports.map((r) => (
                    <li key={r.id}>
                      <ListRow
                        title={
                          <span className='line-clamp-2'>{r.workDone}</span>
                        }
                        meta={[
                          FIELD_PHASE_SHORT[r.phase],
                          formatDayLabel(r.date),
                          fieldZoneText(r.zone),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                        trailing={
                          <StatusPill
                            look={FIELD_REPORT_STATUS_LOOKS[r.status]}
                            size='sm'
                          />
                        }
                        onClick={() => setOpen(r)}
                      />
                    </li>
                  ))}
                </Box>
              ))}

            <ReportDrawer
              report={open}
              onClose={() => setOpen(null)}
              total={project.phases.find((p) => p.phase === open?.phase)?.total}
              inProject
            />
            <StaffReportModal
              opened={reporting}
              onClose={() => setReporting(false)}
              projects={[project]}
              projectId={project.projectId}
              phase={phase}
            />
          </>
        )}
      </LoadState>
    </>
  );
};

export default EngineerFieldProjectPage;
