import { Box, Button } from '@mantine/core';
import { IconCalendarPlus } from '@tabler/icons-react';
import { LoadState, Panel } from '@/components/common';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions } from '@/hooks';
import EventTile from './EventTile';

/** "Plani": the project's planned days (visits, install days…). */
const ProjectPlanSection = () => {
  const { project, open } = useProjectActions();
  return (
    <Panel
      title='Plani'
      compact
      action={
        <Button
          size='sm'
          variant='light'
          leftSection={<IconCalendarPlus size={16} aria-hidden />}
          onClick={() => open({ kind: 'event' })}
        >
          {PROJECT_ACTIONS.addPlanDay}
        </Button>
      }
    >
      <LoadState
        empty={
          project.events.length === 0 &&
          'Ende nuk ka ditë në plan. Shtoni vizitën ose ditët e instalimit.'
        }
      >
        <Box className='grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4'>
          {project.events.map((event) => (
            <EventTile
              key={event.id}
              event={event}
              onOpen={() => open({ kind: 'event', event })}
            />
          ))}
        </Box>
      </LoadState>
    </Panel>
  );
};

export default ProjectPlanSection;
