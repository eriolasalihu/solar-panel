import { Anchor, Box, Button, RingProgress, Tabs, Text } from '@mantine/core';
import {
  IconArrowLeft,
  IconCalendarTime,
  IconClipboardText,
  IconListCheck,
  IconMap2,
  type Icon,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFieldReportById, useStartFieldPlan } from '@/api/queries';
import { Callout, Card, LoadState } from '@/components/common';
import {
  FieldCalculator,
  LiveBadge,
  PhaseDetail,
  PhaseList,
  PhaseRail,
  ProjectReportsList,
  PhaseSchedule,
  PlanEditor,
  ReportDrawer,
  SiteMap,
  StaffReportModal,
} from '@/components/terreni';
import {
  ENGINEER_BUTTON,
  FIELD_PHASE_SHORT,
  FIELD_TEXT,
  fieldPct,
  fieldPhaseNumber,
  LATE_FIELD_STAGES,
} from '@/config';
import {
  useFieldEvents,
  useFieldProjectView,
  useIsWide,
  useOpenParam,
  type FieldViewTab,
} from '@/hooks';
import {
  FieldPhaseStatus,
  type FieldPhaseKey,
  type FieldReport,
} from '@/interfaces';
import { ROUTE_PATHS, projectPath } from '@/routes/paths';

const TABS: { value: FieldViewTab; label: string; icon: Icon }[] = [
  { value: 'faza', label: 'Faza', icon: IconListCheck },
  { value: 'harta', label: 'Harta', icon: IconMap2 },
  { value: 'plani', label: 'Plani', icon: IconCalendarTime },
  { value: 'raportet', label: 'Raportet', icon: IconClipboardText },
];

// One project in the field at '/engineer/field/:projectId'. On top a card
// with the name, where and who, the field progress as a ring, the current
// phase and the live badge. Then the 10 phases (a list down the side on a
// computer, a rail of sketches on a phone) beside the picked view: the
// phase (progress, actions, sub-phases, checks, reports, risks), the site
// map, the plan (contractor, workers, blocks, dates, calculator) or all
// reports. Live.
const EngineerFieldProjectPage = () => {
  const { live } = useFieldEvents();
  const view = useFieldProjectView();
  const { project, phase, tab } = view;
  const [open, setOpen] = useState<FieldReport | null>(null);
  // `?report=` (from the search) opens that report over the project.
  const [linkedId, setLinkedId] = useOpenParam('report');
  const linked = useFieldReportById(open ? null : linkedId);
  const shown = open ?? (linkedId ? (linked.data ?? null) : null);
  const closeReport = () => {
    setOpen(null);
    if (linkedId) setLinkedId(null);
  };
  const [reporting, setReporting] = useState(false);
  // "Shiko të gjitha" on a phase opens Raportet filtered to that phase.
  const [reportsPhase, setReportsPhase] = useState<FieldPhaseKey | null>(null);

  const detail = project?.phases.find((p) => p.phase === phase);
  // No plan yet and already past the installation: ask first.
  const start = useStartFieldPlan();
  const late = project?.stage ? LATE_FIELD_STAGES[project.stage] : undefined;
  const wide = useIsWide();
  const inWork =
    project?.phases.filter((p) => p.status === FieldPhaseStatus.IN_PROGRESS) ??
    [];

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
            <Card padding='none' className='mb-4 p-4 sm:p-5'>
              <Box className='flex items-start gap-4'>
                <Box className='min-w-0 flex-1'>
                  <Text
                    component='h1'
                    className='text-2xl font-semibold leading-tight text-navy-fg'
                  >
                    {project.title}
                  </Text>
                  <Text className='mt-1 text-sm text-secondary'>
                    {[project.location, project.contractor?.name]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  <Box className='mt-3 flex flex-wrap items-center gap-2'>
                    {inWork.length > 1 ? (
                      // Phases run side by side on a site: say all of them.
                      <span className='rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-fg'>
                        Në punë: fazat{' '}
                        {inWork
                          .map((p) => fieldPhaseNumber(p.phase))
                          .join(', ')}
                      </span>
                    ) : (
                      project.currentPhase && (
                        <span className='rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-fg'>
                          Në punë: {fieldPhaseNumber(project.currentPhase)}.{' '}
                          {FIELD_PHASE_SHORT[project.currentPhase]}
                        </span>
                      )
                    )}
                    <LiveBadge live={live} />
                    <Anchor
                      component={Link}
                      to={projectPath(project.projectId)}
                      className='text-sm font-medium'
                    >
                      Profili i projektit →
                    </Anchor>
                  </Box>
                </Box>
                <RingProgress
                  size={92}
                  thickness={9}
                  roundCaps
                  sections={[
                    { value: fieldPct(project.fieldPct), color: 'brand' },
                  ]}
                  aria-label={`Progresi në terren ${fieldPct(project.fieldPct)}%`}
                  label={
                    <Box className='text-center leading-none'>
                      <Text className='text-lg font-bold tabular-nums text-navy-fg'>
                        {fieldPct(project.fieldPct)}%
                      </Text>
                      <Text className='mt-0.5 text-[10px] text-secondary'>
                        në terren
                      </Text>
                    </Box>
                  }
                />
              </Box>
            </Card>

            {!project.plan &&
              (late ? (
                // Reached the field late: ask before closing anything.
                <Callout
                  tone='warning'
                  title={`Projekti është te «${late.label}». A ka përfunduar puna në terren deri te faza ${late.through}?`}
                  className='mb-4'
                  action={
                    <Box className='flex flex-wrap gap-2'>
                      <Button
                        size='sm'
                        loading={
                          start.isPending && start.variables?.closeDone === true
                        }
                        disabled={start.isPending}
                        onClick={() =>
                          start.mutate({
                            projectId: project.projectId,
                            closeDone: true,
                          })
                        }
                      >
                        Po, shëno 0–{late.through} të kryera
                      </Button>
                      <Button
                        size='sm'
                        variant='default'
                        loading={
                          start.isPending &&
                          start.variables?.closeDone === false
                        }
                        disabled={start.isPending}
                        onClick={() =>
                          start.mutate({
                            projectId: project.projectId,
                            closeDone: false,
                          })
                        }
                      >
                        Jo, ndiqe nga fillimi
                      </Button>
                    </Box>
                  }
                >
                  Projekti nuk është ndjekur ende në terren. «Po» i shënon fazat
                  0–{late.through} të kryera; «Jo» e nis nga faza 0.
                </Callout>
              ) : (
                <Callout tone='info' title={FIELD_TEXT.noPlan} className='mb-4'>
                  Plotëso blloqet, kontraktorin dhe afatet te «Plani».
                </Callout>
              ))}

            <Box className='lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-6'>
              {wide ? (
                <Card padding='none' className='sticky top-20 p-2'>
                  <PhaseList
                    phases={project.phases}
                    current={project.currentPhase}
                    selected={phase}
                    onSelect={view.setPhase}
                  />
                </Card>
              ) : (
                <PhaseRail
                  phases={project.phases}
                  current={project.currentPhase}
                  selected={phase}
                  onSelect={view.setPhase}
                />
              )}

              <Box className='min-w-0'>
                {/* The same underlined tabs as the projects page. */}
                <Tabs
                  value={tab}
                  onChange={(v) => {
                    if (!v) return;
                    setReportsPhase(null);
                    view.setTab(v as FieldViewTab);
                  }}
                  keepMounted={false}
                  mt={wide ? 0 : 'md'}
                  mb='md'
                >
                  <Tabs.List>
                    {TABS.map(({ value, label, icon: TabIcon }) => (
                      <Tabs.Tab
                        key={value}
                        value={value}
                        leftSection={<TabIcon size={18} aria-hidden />}
                      >
                        {label}
                      </Tabs.Tab>
                    ))}
                  </Tabs.List>
                </Tabs>

                {tab === 'faza' && detail && (
                  <PhaseDetail
                    key={detail.phase}
                    projectId={project.projectId}
                    phase={detail}
                    onOpenReport={setOpen}
                    onShowAllReports={() => {
                      setReportsPhase(detail.phase);
                      view.setTab('raportet');
                    }}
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
                        .map(
                          (p) => `${p.plannedStart}${p.plannedEnd}${p.total}`,
                        )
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

                {tab === 'raportet' && (
                  <ProjectReportsList
                    projectId={project.projectId}
                    phase={reportsPhase}
                    onClearPhase={() => setReportsPhase(null)}
                    onOpen={setOpen}
                  />
                )}
              </Box>
            </Box>

            <ReportDrawer
              report={shown}
              onClose={closeReport}
              total={
                project.phases.find((p) => p.phase === shown?.phase)?.total
              }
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
