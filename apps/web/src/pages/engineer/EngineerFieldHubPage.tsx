import { Box, Button, Text } from '@mantine/core';
import {
  IconCamera,
  IconCircleCheck,
  IconClipboardText,
  IconClipboardX,
  IconClockExclamation,
  IconInbox,
  IconMapPin,
  IconUsersGroup,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFieldOverview, useFieldReports } from '@/api/queries';
import {
  Callout,
  DpPageHeader,
  EmptyState,
  IconTile,
  ListRow,
  LoadState,
} from '@/components/common';
import { EngineerSection } from '@/components/engineer';
import {
  FieldHubStat,
  FieldHubWide,
  FieldProjectCard,
  FieldWeatherSection,
  TodayPhotosStrip,
  LiveBadge,
  ReportDrawer,
  ReviewCard,
  StaffReportModal,
} from '@/components/terreni';
import { FIELD_STAGES, FIELD_TEXT } from '@/config';
import { useFieldEvents, useFieldHubView, useIsWide } from '@/hooks';
import { FieldReportStatus, type FieldReport } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';

const REVIEW_ID = 'per-shqyrtim';
const PROJECTS_ID = 'projektet-ne-terren';

const PENDING = { status: FieldReportStatus.SUBMITTED };

// "Terreni" (Inxhinieri): the field hub. Reports waiting for Rroni first
// (answer each in one or two taps), then the projects in the field with
// their 10 phases, then reporting himself. Live: a report sent from the
// field shows here at once. On a computer (lg and up) the same content is
// an inbox and a table (FieldHubWide); a `?report=` on a phone is ignored.
const EngineerFieldHubPage = () => {
  const { live } = useFieldEvents();
  const overview = useFieldOverview();
  const pending = useFieldReports(PENDING);
  const [open, setOpen] = useState<FieldReport | null>(null);
  const [reporting, setReporting] = useState(false);

  const projects = overview.data?.projects ?? [];
  const missing = overview.data?.missingReportsToday ?? [];
  // Before 17:00 a missing report is only a soft note; after it, a warning.
  const pastDeadline = overview.data?.deadlinePassed ?? true;
  const missingIds = new Set(
    pastDeadline ? missing.map((m) => m.projectId) : [],
  );
  const reports = pending.data ?? [];
  const lateCount = projects.filter((p) => p.late).length;
  // "Raport ditor" only for projects still in the field (not "Garancia").
  const reportable = projects.filter(
    (p) => !p.stage || FIELD_STAGES.includes(p.stage),
  );
  // Every project is listed; those with a field plan are "in the field".
  const inField = projects.filter((p) => p.hasPlan !== false).length;
  const wide = useIsWide();
  const hub = useFieldHubView();
  const pendingCount = overview.data?.pendingReviewCount ?? reports.length;
  // The header's numbers: coloured only when something waits (the colour
  // is news); each opens the list behind it.
  const headerStats = [
    {
      icon: IconInbox,
      value: pendingCount,
      label: 'për shqyrtim',
      tone: pendingCount > 0 ? ('warning' as const) : undefined,
      onClick: () => hub.setTab('review'),
    },
    {
      icon: IconClipboardX,
      value: missingIds.size,
      label: 'pa raport sot',
      tone: missingIds.size > 0 ? ('danger' as const) : undefined,
      onClick: () => hub.showProjects('missing'),
    },
    {
      icon: IconClockExclamation,
      value: lateCount,
      label: 'vonohen',
      tone: lateCount > 0 ? ('danger' as const) : undefined,
      onClick: () => hub.showProjects('late'),
    },
    {
      icon: IconMapPin,
      value: inField,
      label: 'projekte në terren',
      onClick: () => hub.showProjects('all'),
    },
  ];

  const drawers = (
    <>
      <ReportDrawer report={open} onClose={() => setOpen(null)} />
      <StaffReportModal
        opened={reporting}
        onClose={() => setReporting(false)}
        projects={reportable}
      />
    </>
  );

  if (wide) {
    return (
      <>
        <DpPageHeader
          title='Terreni'
          description={FIELD_TEXT.workspace}
          aside={<LiveBadge live={live} />}
          className='mb-5'
          stats={overview.data ? headerStats : undefined}
          action={
            <>
              <Button
                variant='default'
                component={Link}
                to={ROUTE_PATHS.ENGINEER_FIELD_WORKERS}
                leftSection={<IconUsersGroup size={16} aria-hidden />}
              >
                Punëtorët
              </Button>
              <Button
                variant='default'
                component={Link}
                to={ROUTE_PATHS.ENGINEER_FIELD_QUICK}
                leftSection={<IconCamera size={16} aria-hidden />}
              >
                Raport i shpejtë
              </Button>
              <Button
                leftSection={<IconClipboardText size={16} aria-hidden />}
                onClick={() => setReporting(true)}
              >
                Raport ditor
              </Button>
            </>
          }
        />
        <FieldWeatherSection
          projects={overview.data?.projects ?? []}
          className='mb-5'
        />
        <Box className='mb-5 empty:hidden'>
          <TodayPhotosStrip projects={overview.data?.projects ?? []} />
        </Box>
        <FieldHubWide
          reports={reports}
          reportsLoading={pending.isLoading}
          reportsError={pending.isError}
          overview={overview.data}
          overviewLoading={overview.isLoading}
          overviewError={overview.isError}
          missingIds={missingIds}
          onOpenFull={setOpen}
        />
        {drawers}
      </>
    );
  }

  return (
    <>
      <DpPageHeader
        title='Terreni'
        description={FIELD_TEXT.workspace}
        aside={<LiveBadge live={live} />}
        className='mb-6'
      />

      {/* Grey at 0, coloured only when something waits: the colour is news. */}
      <Box className='grid grid-cols-3 gap-2 sm:gap-3'>
        <FieldHubStat
          value={overview.data?.pendingReviewCount ?? reports.length}
          label='për shqyrtim'
          icon={IconInbox}
          tone='warning'
          to={`#${REVIEW_ID}`}
        />
        <FieldHubStat
          value={missingIds.size}
          label='pa raport'
          icon={IconClipboardX}
          tone='danger'
          to={`#${PROJECTS_ID}`}
        />
        <FieldHubStat
          value={lateCount}
          label='vonohen'
          icon={IconClockExclamation}
          tone='danger'
          to={`#${PROJECTS_ID}`}
        />
      </Box>

      <FieldWeatherSection
        projects={overview.data?.projects ?? []}
        className='mt-6'
      />
      <Box className='mt-6 empty:hidden'>
        <TodayPhotosStrip projects={overview.data?.projects ?? []} />
      </Box>

      <EngineerSection title='Për shqyrtim' id={REVIEW_ID}>
        <LoadState
          loading={pending.isLoading}
          error={pending.isError ? FIELD_TEXT.loadError : null}
          empty={
            reports.length === 0 && (
              <EmptyState icon={IconCircleCheck} title='Asnjë raport nuk pret'>
                Raportet e reja nga terreni shfaqen këtu.
              </EmptyState>
            )
          }
          rows={2}
        >
          <Box component='ul' className='flex flex-col gap-3'>
            {reports.map((report) => (
              <li key={report.id}>
                <ReviewCard report={report} onOpen={setOpen} />
              </li>
            ))}
          </Box>
        </LoadState>
      </EngineerSection>

      <EngineerSection title='Projektet në terren' id={PROJECTS_ID}>
        {missing.length > 0 && (
          <Callout
            tone={pastDeadline ? 'danger' : 'info'}
            title={
              pastDeadline
                ? FIELD_TEXT.missingToday
                : `Ende pa raport sot (afati ${overview.data?.reportDeadline ?? '17:00'})`
            }
            className='mb-3'
          >
            <Box component='ul' className='flex flex-col gap-0.5'>
              {missing.map((m) => (
                <Text component='li' key={m.projectId} className='text-base'>
                  {m.title}
                </Text>
              ))}
            </Box>
          </Callout>
        )}
        <LoadState
          loading={overview.isLoading}
          error={overview.isError ? FIELD_TEXT.loadError : null}
          empty={
            projects.length === 0 && (
              <EmptyState icon={IconMapPin} title='Asnjë projekt në terren'>
                Krijo planin e terrenit te një projekt dhe raportet nisin.
              </EmptyState>
            )
          }
          rows={2}
        >
          <Box component='ul' className='flex flex-col gap-3'>
            {projects.map((p) => (
              <li key={p.projectId}>
                <FieldProjectCard
                  project={p}
                  missingToday={missingIds.has(p.projectId)}
                />
              </li>
            ))}
          </Box>
        </LoadState>
      </EngineerSection>

      <EngineerSection title='Raporto'>
        <Box component='ul' className='flex flex-col gap-2'>
          <li>
            <ListRow
              leading={<IconTile icon={IconClipboardText} tone='accent' />}
              title='Raport ditor për një fazë'
              meta='Si ekipi: çka u krye, foto, probleme, plani për nesër'
              onClick={() => setReporting(true)}
            />
          </li>
          <li>
            <ListRow
              leading={<IconTile icon={IconCamera} tone='primary' />}
              title='Raport i shpejtë'
              meta='Foto, zë ose shënim për një projekt'
              to={ROUTE_PATHS.ENGINEER_FIELD_QUICK}
            />
          </li>
          <li>
            <ListRow
              leading={<IconTile icon={IconUsersGroup} tone='neutral' />}
              title='Punëtorët e terrenit'
              meta='Hyrja me telefon dhe PIN, projektet e secilit'
              to={ROUTE_PATHS.ENGINEER_FIELD_WORKERS}
            />
          </li>
        </Box>
      </EngineerSection>

      {drawers}
    </>
  );
};

export default EngineerFieldHubPage;
