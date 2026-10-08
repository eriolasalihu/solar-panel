import { Box, Text } from '@mantine/core';
import { IconAlertTriangle, IconClockExclamation } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Card, StatusPill, TagPill } from '@/components/common';
import { PhaseSketch } from '@/components/field';
import {
  FIELD_MISSING_REPORT_LOOK,
  FIELD_PHASE_SHORT,
  fieldPct,
  fieldPhaseNumber,
  fieldProgressText,
} from '@/config';
import type { FieldProjectSummary } from '@/interfaces';
import { engineerFieldProjectPath } from '@/routes/paths';
import { pluralize, timeAgo } from '@/utils';
import PhaseMiniBars from './PhaseMiniBars';

type FieldProjectCardProps = {
  project: FieldProjectSummary;
  missingToday?: boolean;
};

/**
 * A project in the field, in "Terreni": name and place, the field
 * percentage, the 10 phase bars, the current phase with its sketch, and
 * what needs attention (late, today's report missing, problems).
 */
const FieldProjectCard = ({
  project: p,
  missingToday,
}: FieldProjectCardProps) => {
  const current = p.phases.find((ph) => ph.phase === p.currentPhase);
  const progress =
    current && fieldProgressText(current.done, current.total, current.unit);
  return (
    <Card
      component={Link}
      to={engineerFieldProjectPath(p.projectId)}
      padding='none'
      interactive
      tone={p.late ? 'danger' : undefined}
      className='flex flex-col gap-3 p-4'
    >
      <Box className='flex items-start justify-between gap-3'>
        <Box className='min-w-0'>
          <Text className='text-lg font-bold leading-snug text-default'>
            {p.title}
          </Text>
          <Text className='text-base text-secondary'>
            {[p.location, p.contractor?.name].filter(Boolean).join(' · ')}
          </Text>
        </Box>
        <Text className='shrink-0 text-2xl font-bold tabular-nums text-navy-fg'>
          {fieldPct(p.fieldPct)}%
        </Text>
      </Box>

      <PhaseMiniBars phases={p.phases} current={p.currentPhase} late={p.late} />

      {p.currentPhase && (
        <Box className='flex items-center gap-3'>
          <PhaseSketch phase={p.currentPhase} size='icon' />
          <Box className='min-w-0'>
            <Text className='text-base font-semibold text-default'>
              Faza {fieldPhaseNumber(p.currentPhase)} ·{' '}
              {FIELD_PHASE_SHORT[p.currentPhase]}
            </Text>
            {progress && (
              <Text className='text-sm tabular-nums text-secondary'>
                {progress}
              </Text>
            )}
          </Box>
        </Box>
      )}

      {(p.late || missingToday || p.openProblems > 0) && (
        <Box className='flex flex-wrap gap-1.5'>
          {p.late && (
            <TagPill
              label={p.lateDays ? `Vonohet ${p.lateDays} ditë` : 'Vonohet'}
              tone='danger'
              icon={IconClockExclamation}
              size='md'
            />
          )}
          {missingToday && (
            <StatusPill look={FIELD_MISSING_REPORT_LOOK} size='sm' />
          )}
          {p.openProblems > 0 && (
            <TagPill
              label={pluralize(
                p.openProblems,
                'problem i hapur',
                'probleme të hapura',
              )}
              tone='warning'
              icon={IconAlertTriangle}
            />
          )}
        </Box>
      )}

      <Text className='text-sm text-secondary'>
        {p.lastReportAt
          ? `Raporti i fundit ${timeAgo(p.lastReportAt)}`
          : 'Ende pa raporte'}
      </Text>
    </Card>
  );
};

export default FieldProjectCard;
