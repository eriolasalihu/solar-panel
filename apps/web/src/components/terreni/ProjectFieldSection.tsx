import { Box, Button, Text } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { useFieldProjectDetail } from '@/api/queries';
import { Callout, Panel, StatusPill } from '@/components/common';
import { PhaseSketch } from '@/components/field';
import {
  FIELD_PHASE_SHORT,
  FIELD_REPORT_STATUS_LOOKS,
  FIELD_TEXT,
  fieldPct,
  fieldPhaseNumber,
  fieldProgressText,
  FIELD_STAGES,
  NOT_FIELD_STAGE_TEXT,
} from '@/config';
import { FieldReportStatus } from '@/interfaces';
import { engineerFieldProjectPath } from '@/routes/paths';
import { formatDate, pluralize, timeAgo } from '@/utils';
import PhaseMiniBars from './PhaseMiniBars';

/**
 * "Puna në terren" on a project's profile: the current phase with its
 * sketch, the field %, the 10 phase bars, the last report and the
 * forecast, and the way to the field view. A project with no field plan
 * yet gets a short note and the way to make one.
 */
const ProjectFieldSection = ({ projectId }: { projectId: number }) => {
  const { data: p } = useFieldProjectDetail(projectId);
  if (!p) return null;
  if (!p.plan) {
    const inField = !p.stage || FIELD_STAGES.includes(p.stage);
    if (!inField) {
      return (
        <Panel title={FIELD_TEXT.workspace} compact>
          <Text className='text-sm text-secondary'>{NOT_FIELD_STAGE_TEXT}</Text>
        </Panel>
      );
    }
    return (
      <Panel
        title={FIELD_TEXT.workspace}
        compact
        action={
          <Button
            component={Link}
            to={engineerFieldProjectPath(projectId)}
            variant='light'
            size='sm'
            rightSection={<IconArrowRight size={16} aria-hidden />}
          >
            Krijo planin
          </Button>
        }
      >
        <Text className='text-sm text-secondary'>
          {FIELD_TEXT.noPlan} Plani krijohet te terreni (blloqet, kontraktori,
          afatet) ose vetë me raportin e parë ditor.
        </Text>
      </Panel>
    );
  }

  const current = p.phases.find((ph) => ph.phase === p.currentPhase);
  const counted =
    current && fieldProgressText(current.done, current.total, current.unit);
  const last = p.reports[0];
  const waiting = p.reports.filter(
    (r) => r.status === FieldReportStatus.SUBMITTED,
  ).length;

  return (
    <Panel
      title={FIELD_TEXT.workspace}
      compact
      action={
        <Button
          component={Link}
          to={engineerFieldProjectPath(projectId)}
          variant='subtle'
          size='sm'
          rightSection={<IconArrowRight size={16} aria-hidden />}
        >
          Hap terrenin
        </Button>
      }
    >
      <Box className='flex flex-col gap-3'>
        <Box className='flex items-center gap-3'>
          {p.currentPhase && <PhaseSketch phase={p.currentPhase} size='sm' />}
          <Box className='min-w-0 flex-1'>
            <Text className='text-sm font-semibold text-default'>
              {p.currentPhase
                ? `Faza ${fieldPhaseNumber(p.currentPhase)} · ${FIELD_PHASE_SHORT[p.currentPhase]}`
                : 'Të gjitha fazat të kryera'}
            </Text>
            {counted && (
              <Text className='text-xs tabular-nums text-secondary'>
                {counted}
              </Text>
            )}
          </Box>
          <Text className='shrink-0 text-xl font-bold tabular-nums text-navy-fg'>
            {fieldPct(p.fieldPct)}%
          </Text>
        </Box>
        <PhaseMiniBars
          phases={p.phases}
          current={p.currentPhase}
          late={p.late}
        />
        <Box className='flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-secondary'>
          <span>
            {last
              ? `Raporti i fundit ${timeAgo(last.createdAt)}`
              : 'Ende pa raporte'}
          </span>
          {p.forecastEnd && (
            <span
              className={p.late ? 'font-semibold text-danger-fg' : undefined}
            >
              Parashikimi {formatDate(p.forecastEnd, 'd MMM')}
              {p.plannedEnd
                ? ` (plani ${formatDate(p.plannedEnd, 'd MMM')})`
                : ''}
            </span>
          )}
          {waiting > 0 && (
            <StatusPill
              look={{
                ...FIELD_REPORT_STATUS_LOOKS[FieldReportStatus.SUBMITTED],
                label: pluralize(
                  waiting,
                  'raport për shqyrtim',
                  'raporte për shqyrtim',
                ),
              }}
              size='sm'
            />
          )}
        </Box>
        {p.late && p.lateDays ? (
          <Callout tone='danger' role='status'>
            Sipas ritmit, terreni vonohet {p.lateDays} ditë.
          </Callout>
        ) : null}
      </Box>
    </Panel>
  );
};

export default ProjectFieldSection;
