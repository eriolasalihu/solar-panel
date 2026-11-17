import { Box, Button } from '@mantine/core';
import { IconCalendarPlus } from '@tabler/icons-react';
import { LoadState, Panel } from '@/components/common';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions, useStageFilter } from '@/hooks';
import { EventTile } from '@/components/projects';

/** "Plani": the project's planned days (visits, install days…). */
const ProjectPlanSection = () => {
  const { project, open } = useProjectActions();
  const stage = useStageFilter();
  const events = project.events.filter((e) => stage.inStage(e.date));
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
        loading={stage.loading}
        empty={
          events.length === 0 &&
          (stage.active
            ? stage.emptyText
            : 'Ende nuk ka ditë në plan. Shtoni vizitën ose ditët e instalimit.')
        }
      >
        <Box className='grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4'>
          {events.map((event) => (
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
