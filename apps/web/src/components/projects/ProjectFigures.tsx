import { Box } from '@mantine/core';
import {
  IconBolt,
  IconCalendarDue,
  IconCurrencyEuro,
  IconListCheck,
  IconStairs,
} from '@tabler/icons-react';
import { StatCard } from '@/components/common';
import { STAGE_COUNT } from '@/config';
import { useProjectActions, useProjectStageMove } from '@/hooks';
import { formatDate, formatDayLabel, formatEuro, formatKw } from '@/utils';

/**
 * The project in five numbers, from the profile itself (no extra
 * request): value, power, stage, checklist and the stage's deadline,
 * which turns red when late.
 */
const ProjectFigures = () => {
  const { project: p } = useProjectActions();
  const move = useProjectStageMove(p);
  const late = p.daysLate > 0;

  return (
    <Box className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5'>
      <StatCard
        layout='tile'
        label='Vlera'
        value={p.valueEur != null ? formatEuro(p.valueEur) : '–'}
        icon={IconCurrencyEuro}
      />
      <StatCard
        layout='tile'
        label='Fuqia'
        value={p.capacityKw != null ? formatKw(p.capacityKw) : '–'}
        note={p.batteryKwh != null ? `Bateria ${p.batteryKwh} kWh` : undefined}
        icon={IconBolt}
        tone='info'
      />
      <StatCard
        layout='tile'
        label='Faza'
        value={`${move.current.number} nga ${STAGE_COUNT}`}
        note={move.current.label}
        icon={IconStairs}
      />
      <StatCard
        layout='tile'
        label='Lista e kontrollit'
        value={`${move.done} nga ${move.total}`}
        note={move.complete ? 'E plotësuar' : 'Të shënuara'}
        icon={IconListCheck}
        tone='success'
        highlight={move.complete}
      />
      <StatCard
        layout='tile'
        label='Afati i fazës'
        value={p.stageDueAt ? formatDate(p.stageDueAt, 'd MMM') : 'Pa afat'}
        note={
          late
            ? `${p.daysLate} ditë vonesë`
            : p.stageDueAt
              ? formatDayLabel(p.stageDueAt)
              : undefined
        }
        icon={IconCalendarDue}
        tone={late ? 'danger' : 'warning'}
        highlight={late}
        // Two columns on a phone leave the fifth tile alone on its row.
        className='col-span-2 sm:col-span-1'
      />
    </Box>
  );
};

export default ProjectFigures;
