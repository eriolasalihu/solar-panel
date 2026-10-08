import { Button, Text } from '@mantine/core';
import {
  IconArrowBackUp,
  IconCircleDashed,
  IconClock,
  IconEdit,
  IconPencilPlus,
} from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Card, StatusPill } from '@/components/common';
import {
  FIELD_MISSING_REPORT_LOOK,
  FIELD_PHASE_SHORT,
  FIELD_REPORT_DEADLINE_HOUR,
  FIELD_TEXT,
  FIELD_WORKER_REPORT_LOOKS,
  fieldPhaseName,
  type StatusLook,
} from '@/config';
import { FieldReportStatus, type FieldMyProject } from '@/interfaces';
import { terrenReportPath } from '@/routes/paths';
import PhaseSketch from '../PhaseSketch';

const NOT_YET: StatusLook = {
  label: 'Ende pa raport sot',
  tone: 'neutral',
  icon: IconCircleDashed,
};

/** Before the deadline a missing report is a gentle reminder. */
const DUE_TODAY: StatusLook = {
  label: `Raporti i sotëm: deri në ${FIELD_REPORT_DEADLINE_HOUR}:00`,
  tone: 'warning',
  icon: IconClock,
};

type MyProjectCardProps = {
  project: FieldMyProject;
  /** A report started on this phone today and not sent yet. */
  hasDraft: boolean;
};

/**
 * A project on the worker's home: the current phase's sketch, the
 * project, today's report status (live) and one big button — "Raporto
 * sot", or "Rregullo dhe dërgo përsëri" when Rroni sent it back.
 */
const MyProjectCard = ({ project, hasDraft }: MyProjectCardProps) => {
  const today = project.todayReport;
  const late = new Date().getHours() >= FIELD_REPORT_DEADLINE_HOUR;
  const look: StatusLook = today
    ? today.status === FieldReportStatus.RETURNED
      ? {
          ...FIELD_WORKER_REPORT_LOOKS[today.status],
          label: FIELD_TEXT.returned(today.reviewNote ?? null),
        }
      : FIELD_WORKER_REPORT_LOOKS[today.status]
    : !project.reportMissingToday
      ? NOT_YET
      : late
        ? FIELD_MISSING_REPORT_LOOK
        : DUE_TODAY;
  const returned = today?.status === FieldReportStatus.RETURNED;
  const sent = today && !returned;
  const phase = project.currentPhase;

  return (
    <Card padding='none' className='flex flex-col gap-4 overflow-hidden pb-4'>
      {phase && (
        <div className='flex items-center gap-3 bg-surface-muted p-3'>
          <PhaseSketch phase={phase} size='md' className='w-32' />
          <div className='min-w-0'>
            <Text className='text-sm font-semibold uppercase tracking-wide text-secondary'>
              Faza tani
            </Text>
            <Text className='text-lg font-bold leading-snug text-navy-fg'>
              {fieldPhaseName(phase)}
            </Text>
          </div>
        </div>
      )}
      <div className='flex flex-col gap-3 px-4'>
        <div>
          <Text
            component='h2'
            className='text-2xl font-bold leading-tight text-default'
          >
            {project.title}
          </Text>
          {project.location && (
            <Text className='text-base text-secondary'>{project.location}</Text>
          )}
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <StatusPill look={look} />
        </div>
        {project.phasesInProgress.length > 1 && (
          <Text className='text-base text-secondary'>
            Në punë:{' '}
            {project.phasesInProgress
              .map((p) => FIELD_PHASE_SHORT[p])
              .join(', ')}
          </Text>
        )}
        {hasDraft && !sent && (
          <Text className='text-base font-semibold text-accent-fg'>
            Ke një raport të nisur në këtë telefon.
          </Text>
        )}
        {returned ? (
          <Button
            component={Link}
            to={terrenReportPath(project.projectId, today.id)}
            size='xl'
            h={64}
            color='danger'
            leftSection={<IconArrowBackUp size={28} aria-hidden />}
            className='text-lg'
          >
            {FIELD_TEXT.fixAndResend}
          </Button>
        ) : sent ? (
          <>
            <Button
              component={Link}
              to={terrenReportPath(project.projectId, today.id)}
              size='xl'
              h={60}
              variant='default'
              leftSection={<IconEdit size={26} aria-hidden />}
            >
              Ndrysho raportin
            </Button>
            {project.phasesInProgress.length > 1 && (
              <Button
                component={Link}
                to={terrenReportPath(project.projectId)}
                size='lg'
                h={56}
                variant='subtle'
                color='navy'
                leftSection={<IconPencilPlus size={24} aria-hidden />}
              >
                Raporto një fazë tjetër
              </Button>
            )}
          </>
        ) : (
          <Button
            component={Link}
            to={terrenReportPath(project.projectId)}
            size='xl'
            h={64}
            color='accent'
            leftSection={<IconPencilPlus size={28} aria-hidden />}
            className='text-xl'
          >
            {hasDraft ? 'Vazhdo raportin' : 'Raporto sot'}
          </Button>
        )}
      </div>
    </Card>
  );
};

export default MyProjectCard;
