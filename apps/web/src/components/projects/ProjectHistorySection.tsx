import { Box, Button, Text } from '@mantine/core';
import { useState } from 'react';
import { useProjectHistory } from '@/api/queries';
import { LoadState, Panel } from '@/components/common';
import { HISTORY_SHOWN, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectActions } from '@/hooks';
import { formatDayLabel } from '@/utils';

/** "Historiku": what happened, newest first; the first 10, then all. */
const ProjectHistorySection = () => {
  const { project } = useProjectActions();
  const {
    data: entries = [],
    isLoading,
    isError,
  } = useProjectHistory(project.id);
  const [all, setAll] = useState(false);
  const shown = all ? entries : entries.slice(0, HISTORY_SHOWN);

  return (
    <Panel title='Historiku' compact>
      <LoadState
        loading={isLoading}
        error={isError ? PROJECT_LOAD_ERRORS.history : null}
        empty={entries.length === 0 && 'Ende nuk ka ndodhur asgjë.'}
      >
        <Box component='ol' className='flex flex-col'>
          {shown.map((entry, i) => (
            <Box
              component='li'
              key={`${entry.date}-${i}`}
              className='border-l-2 border-line py-1.5 pl-3'
            >
              <Text className='text-xs text-secondary'>
                {formatDayLabel(entry.date, { time: true })}
                {entry.person && ` · ${entry.person.fullName}`}
              </Text>
              <Text className='text-sm text-default'>{entry.text}</Text>
            </Box>
          ))}
        </Box>
        {entries.length > HISTORY_SHOWN && (
          <Button
            mt='sm'
            size='sm'
            variant='subtle'
            onClick={() => setAll((v) => !v)}
          >
            {all ? 'Shfaq më pak' : `Shiko të gjitha (${entries.length})`}
          </Button>
        )}
      </LoadState>
    </Panel>
  );
};

export default ProjectHistorySection;
