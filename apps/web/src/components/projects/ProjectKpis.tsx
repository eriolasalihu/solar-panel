import { Box } from '@mantine/core';
import {
  IconAlertTriangle,
  IconBriefcase,
  IconClock,
  IconTool,
} from '@tabler/icons-react';
import { StatCard } from '@/components/common';
import { BoardColumn, type IProjectsOverview } from '@/interfaces';

const BOARD = '?tab=board';
const LINK_LABEL = 'Shiko në tabelë';

/** "a, b dhe 2 të tjerë": the first names of a list, kept short. */
const firstFew = (items: string[], fallback: string) => {
  if (items.length === 0) return fallback;
  const shown = items.slice(0, 2).join(', ');
  return items.length > 2 ? `${shown} +${items.length - 2}` : shown;
};

/** The four headline numbers of "Sot"; each opens the board filtered. */
const ProjectKpis = ({ kpis }: { kpis: IProjectsOverview['kpis'] }) => (
  <Box className='grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4'>
    <StatCard
      icon={IconBriefcase}
      label='Projekte aktive'
      value={kpis.active}
      note={`+${kpis.inWarranty} në garanci`}
      to={BOARD}
      linkLabel={LINK_LABEL}
      tone='neutral'
    />
    <StatCard
      icon={IconAlertTriangle}
      label='Me vonesë'
      value={kpis.late}
      note={firstFew(kpis.lateTitles, 'Asnjë projekt me vonesë')}
      to={`${BOARD}&show=late`}
      linkLabel={LINK_LABEL}
      tone={kpis.late > 0 ? 'danger' : 'neutral'}
      highlight={kpis.late > 0}
    />
    <StatCard
      icon={IconTool}
      label='Instalime këtë javë'
      value={kpis.installsThisWeek}
      note={firstFew(kpis.installPlaces, 'Asnjë instalim i planifikuar')}
      to={`${BOARD}&column=${BoardColumn.MATERIAL_INSTALL}`}
      linkLabel={LINK_LABEL}
      tone='neutral'
    />
    <StatCard
      icon={IconClock}
      label='Pres nga të tjerët'
      value={kpis.waiting}
      note={firstFew(kpis.waitingWho, 'Askush nuk po pritet')}
      to={`${BOARD}&show=waiting`}
      linkLabel={LINK_LABEL}
      tone={kpis.waiting > 0 ? 'warning' : 'neutral'}
      highlight={kpis.waiting > 0}
    />
  </Box>
);

export default ProjectKpis;
