import { Box } from '@mantine/core';
import {
  IconAlertTriangle,
  IconBriefcase,
  IconClock,
  IconTool,
} from '@tabler/icons-react';
import { StatCard } from '@/components/common';
import { BoardColumn, type IProjectsOverview } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';

// The tiles live on "Sot" and open the projects board, filtered.
const BOARD = `${ROUTE_PATHS.PROJECTS}?tab=board`;

/** "a, b dhe 2 të tjerë": the first names of a list, kept short. */
const firstFew = (items: string[], fallback: string) => {
  if (items.length === 0) return fallback;
  const shown = items.slice(0, 2).join(', ');
  return items.length > 2 ? `${shown} +${items.length - 2}` : shown;
};

/**
 * The four headline numbers of "Sot" as admin tiles (like the stock
 * overview); each opens the board filtered. Late and waiting colour their
 * number when there are any.
 */
const ProjectKpis = ({ kpis }: { kpis: IProjectsOverview['kpis'] }) => (
  <Box className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
    <StatCard
      icon={IconBriefcase}
      label='Projekte aktive'
      value={kpis.active}
      note={`+${kpis.inWarranty} në garanci`}
      to={BOARD}
      layout='tile'
      tone='neutral'
    />
    <StatCard
      icon={IconAlertTriangle}
      label='Me vonesë'
      value={kpis.late}
      note={firstFew(kpis.lateTitles, 'Asnjë projekt me vonesë')}
      to={`${BOARD}&show=late`}
      layout='tile'
      tone={kpis.late > 0 ? 'danger' : 'neutral'}
      highlight={kpis.late > 0}
    />
    <StatCard
      icon={IconTool}
      label='Instalime këtë javë'
      value={kpis.installsThisWeek}
      note={firstFew(kpis.installPlaces, 'Asnjë instalim i planifikuar')}
      to={`${BOARD}&column=${BoardColumn.MATERIAL_INSTALL}`}
      layout='tile'
      tone='neutral'
    />
    <StatCard
      icon={IconClock}
      label='Pres nga të tjerët'
      value={kpis.waiting}
      note={firstFew(kpis.waitingWho, 'Askush nuk po pritet')}
      to={`${BOARD}&show=waiting`}
      layout='tile'
      tone={kpis.waiting > 0 ? 'warning' : 'neutral'}
      highlight={kpis.waiting > 0}
    />
  </Box>
);

export default ProjectKpis;
