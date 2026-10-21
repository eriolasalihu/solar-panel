import { Box, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconClock,
  IconClockExclamation,
  IconMapPin,
} from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Card, StatusPill, TagPill } from '@/components/common';
import { PhaseSketch } from '@/components/field';
import { FIELD_MISSING_REPORT_LOOK, fieldPct } from '@/config';
import type { FieldProjectSummary } from '@/interfaces';
import { engineerFieldProjectPath } from '@/routes/paths';
import { pluralize, timeAgo } from '@/utils';
import FieldProgressBar from './FieldProgressBar';
import { fieldProjectPhaseLine } from './hubText';

type FieldProjectCardProps = {
  project: FieldProjectSummary;
  missingToday?: boolean;
};

/**
 * A project in the field, in "Terreni": name and place with the field %
 * in a soft pill, ONE thin bar (ten partial bars were hard to read on a
 * phone), the current phase in a muted box ("Faza 3 nga 10" over
 * "Shtyllat · 310 / 576 shtylla"), small pills for what needs attention,
 * and the last report. No coloured edge: the pills say when it's late.
 */
const FieldProjectCard = ({
  project: p,
  missingToday,
}: FieldProjectCardProps) => {
  const pct = fieldPct(p.fieldPct);
  const phaseLine = fieldProjectPhaseLine(p);
  // "Faza 3 nga 10 · Shtyllat · 310 / 576 shtylla" → small label + value.
  const split = phaseLine.indexOf(' · ');
  const phaseLabel = split > 0 ? phaseLine.slice(0, split) : null;
  const phaseValue = split > 0 ? phaseLine.slice(split + 3) : phaseLine;
  const place = [p.location, p.contractor?.name].filter(Boolean).join(' · ');

  return (
    <Card
      component={Link}
      to={engineerFieldProjectPath(p.projectId)}
      padding='none'
      interactive
      className='flex flex-col gap-3 p-4 transition-transform active:scale-[0.99]'
    >
      <Box className='flex items-start justify-between gap-3'>
        <Box className='min-w-0'>
          <Text className='text-base font-bold leading-snug text-default'>
            {p.title}
          </Text>
          {place && (
            <Text className='mt-0.5 flex items-center gap-1 text-sm text-secondary'>
              <IconMapPin size={14} aria-hidden className='shrink-0' />
              <span className='truncate'>{place}</span>
            </Text>
          )}
        </Box>
        {p.hasPlan === false ? (
          <TagPill label='Pa plan' tone='neutral' />
        ) : (
          <Box
            className={`shrink-0 rounded-xl px-2.5 py-1 text-center ${
              p.late ? 'bg-danger-soft' : 'bg-surface-muted'
            }`}
          >
            <Text
              className={`text-lg font-bold leading-tight tabular-nums ${
                p.late ? 'text-danger-fg' : 'text-navy-fg'
              }`}
            >
              {pct}%
            </Text>
            <Text className='text-[10px] font-medium uppercase tracking-wide text-secondary'>
              e kryer
            </Text>
          </Box>
        )}
      </Box>

      {p.hasPlan !== false && (
        <FieldProgressBar
          pct={pct}
          late={p.late}
          label={`Puna në terren: ${pct}%${p.late ? ', vonohet' : ''}`}
        />
      )}

      <Box className='flex items-center gap-3 rounded-xl bg-surface-muted px-3 py-2'>
        {p.currentPhase && <PhaseSketch phase={p.currentPhase} size='icon' />}
        <Box className='min-w-0'>
          {phaseLabel && (
            <Text className='text-xs text-secondary'>{phaseLabel}</Text>
          )}
          <Text className='text-sm font-semibold tabular-nums text-default'>
            {phaseValue}
          </Text>
        </Box>
      </Box>

      {(p.late || missingToday || p.openProblems > 0) && (
        <Box className='flex flex-wrap gap-1.5'>
          {p.late && (
            <TagPill
              label={p.lateDays ? `Vonohet ${p.lateDays} ditë` : 'Vonohet'}
              tone='danger'
              icon={IconClockExclamation}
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

      <Box className='flex items-center gap-1.5 border-t border-line pt-2.5 text-xs text-secondary'>
        <IconClock size={14} aria-hidden className='shrink-0' />
        <span className='flex-1'>
          {p.lastReportAt
            ? `Raporti i fundit ${timeAgo(p.lastReportAt)}`
            : 'Ende pa raporte'}
        </span>
        <IconChevronRight size={16} aria-hidden className='text-tertiary' />
      </Box>
    </Card>
  );
};

export default FieldProjectCard;
