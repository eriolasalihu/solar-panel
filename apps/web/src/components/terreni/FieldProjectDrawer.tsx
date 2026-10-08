import { Box, Button, Drawer, Progress, Text } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useFieldReports } from '@/api/queries';
import {
  Callout,
  ReportPhotos,
  SectionLabel,
  StatusPill,
} from '@/components/common';
import { PhaseSketch } from '@/components/field';
import {
  FIELD_PHASE_ORDER,
  FIELD_PHASE_SHORT,
  FIELD_PHASE_STATUS_LOOKS,
  fieldPct,
  fieldPhaseNumber,
  fieldPhaseTone,
  fieldProgressText,
  toneToMantine,
} from '@/config';
import { useIsMobile } from '@/hooks';
import {
  FieldPhaseStatus,
  FieldReportStatus,
  type FieldProjectSummary,
} from '@/interfaces';
import { engineerFieldProjectPath } from '@/routes/paths';
import { fieldAuthorText, fieldZoneText, formatDate, timeAgo } from '@/utils';
import ReviewActions from './ReviewActions';

const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => {
  const id = useId();
  return (
    <Box component='section' aria-labelledby={id}>
      <SectionLabel className='mb-2'>
        <span id={id}>{title}</span>
      </SectionLabel>
      {children}
    </Box>
  );
};

const Fact = ({
  label,
  value,
  danger,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) => (
  <Box className='bg-surface px-3 py-2'>
    <Text className='text-[13px] text-secondary'>{label}</Text>
    <Text
      className={`text-base font-semibold tabular-nums ${danger ? 'text-danger-fg' : 'text-default'}`}
    >
      {value}
    </Text>
  </Box>
);

const Body = ({ project: p }: { project: FieldProjectSummary }) => {
  const { data: pending = [] } = useFieldReports({
    projectId: p.projectId,
    status: FieldReportStatus.SUBMITTED,
  });
  const byKey = new Map(p.phases.map((ph) => [ph.phase, ph]));
  const day = (d: string | null) => (d ? formatDate(d, 'd MMM yyyy') : '—');

  return (
    <Box className='flex flex-col gap-6 pb-[max(1rem,env(safe-area-inset-bottom))]'>
      <Box className='grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-line ring-1 ring-line'>
        <Fact label='Terreni' value={`${fieldPct(p.fieldPct)}%`} />
        <Fact
          label='Faza aktuale'
          value={
            p.currentPhase
              ? `${fieldPhaseNumber(p.currentPhase)}. ${FIELD_PHASE_SHORT[p.currentPhase]}`
              : 'E kryer'
          }
        />
        <Fact label='Parashikimi' value={day(p.forecastEnd)} danger={p.late} />
        <Fact label='Sipas planit' value={day(p.plannedEnd)} />
      </Box>
      {p.late && (
        <Callout tone='danger' role='status'>
          {p.lateDays
            ? `Sipas ritmit të tanishëm projekti vonohet ${p.lateDays} ditë.`
            : 'Projekti ka kaluar afatin e planit.'}
        </Callout>
      )}

      {pending.length > 0 && (
        <Section title={`Për shqyrtim (${pending.length})`}>
          <Box component='ul' className='flex flex-col gap-3'>
            {pending.map((r) => (
              <Box
                component='li'
                key={r.id}
                className='flex flex-col gap-3 rounded-xl bg-warning-soft p-3 ring-1 ring-warning-line'
              >
                <Box>
                  <Text className='text-sm text-secondary'>
                    {FIELD_PHASE_SHORT[r.phase]}
                    {fieldZoneText(r.zone)
                      ? ` · ${fieldZoneText(r.zone)}`
                      : ''}{' '}
                    · {fieldAuthorText(r)} · {timeAgo(r.createdAt)}
                  </Text>
                  <Text className='whitespace-pre-line text-base font-semibold text-default'>
                    {r.workDone}
                  </Text>
                  {r.problems && (
                    <Text className='mt-1 text-sm text-warning-fg'>
                      Probleme: {r.problems}
                    </Text>
                  )}
                </Box>
                <ReportPhotos
                  photos={r.photos.map((ph) => ({ id: ph.id, url: ph.url }))}
                />
                <ReviewActions report={r} compact />
              </Box>
            ))}
          </Box>
        </Section>
      )}

      <Section title='Fazat'>
        <Box
          component='ol'
          className='flex flex-col divide-y divide-line rounded-xl ring-1 ring-line'
        >
          {FIELD_PHASE_ORDER.map((key) => {
            const ph = byKey.get(key);
            const status = ph?.status ?? FieldPhaseStatus.NOT_STARTED;
            const pct = ph ? fieldPct(ph.pct) : 0;
            const counted = ph && fieldProgressText(ph.done, ph.total, ph.unit);
            return (
              <li key={key} className='flex items-center gap-3 px-3 py-2'>
                <PhaseSketch phase={key} size='icon' className='w-9' />
                <Box className='min-w-0 flex-1'>
                  <Box className='flex items-center justify-between gap-2'>
                    <Text className='truncate text-sm font-semibold text-default'>
                      {fieldPhaseNumber(key)}. {FIELD_PHASE_SHORT[key]}
                    </Text>
                    <Text className='shrink-0 text-sm font-semibold tabular-nums text-default'>
                      {pct}%
                    </Text>
                  </Box>
                  <Progress
                    value={pct}
                    size='sm'
                    radius='xl'
                    my={4}
                    color={toneToMantine(fieldPhaseTone(status, p.late))}
                    aria-hidden
                  />
                  <Box className='flex items-center justify-between gap-2'>
                    <StatusPill
                      look={FIELD_PHASE_STATUS_LOOKS[status]}
                      size='sm'
                    />
                    {counted && (
                      <Text className='truncate text-[13px] tabular-nums text-secondary'>
                        {counted}
                      </Text>
                    )}
                  </Box>
                </Box>
              </li>
            );
          })}
        </Box>
      </Section>

      {p.todayPhotos.length > 0 && (
        <Section title='Fotot e sotme'>
          <ReportPhotos
            photos={p.todayPhotos.map((ph, i) => ({ id: i, url: ph.url }))}
          />
        </Section>
      )}

      <Button
        component={Link}
        to={engineerFieldProjectPath(p.projectId)}
        size='md'
        variant='light'
        rightSection={<IconArrowRight size={18} aria-hidden />}
      >
        Hap pamjen e plotë të terrenit
      </Button>
    </Box>
  );
};

/**
 * A project of "Fazat e Projektit" in a drawer from the right (full
 * screen on phones): the numbers, reports waiting (approve or return
 * here), the 10 phases with their progress, today's photos, and the way
 * to the full field view.
 */
const FieldProjectDrawer = ({
  project,
  onClose,
}: {
  project: FieldProjectSummary | null;
  onClose: () => void;
}) => {
  const isMobile = useIsMobile();
  return (
    <Drawer
      opened={Boolean(project)}
      onClose={onClose}
      position='right'
      size={isMobile ? '100%' : 480}
      title={
        project && (
          <Box className='min-w-0'>
            <Text className='truncate text-lg font-semibold text-default'>
              {project.title}
            </Text>
            <Text className='truncate text-[13px] text-secondary'>
              {[project.location, project.contractor?.name]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </Box>
        )
      }
      classNames={{
        header: 'border-b border-line pt-[max(1rem,env(safe-area-inset-top))]',
        title: 'min-w-0',
        body: 'pt-4',
      }}
      closeButtonProps={{ 'aria-label': 'Mbyll', size: 'lg' }}
    >
      {project && <Body project={project} />}
    </Drawer>
  );
};

export default FieldProjectDrawer;
