import { Box, Text } from '@mantine/core';
import { EmptyState, ListRow } from '@/components/common';
import { LONG_WAIT_DAYS } from '@/config';
import type { IDependency } from '@/interfaces';

// The few waiting items holding things up longest.
const LongestWaitsList = ({ waits }: { waits: IDependency[] }) => {
  if (waits.length === 0) {
    return <EmptyState>Nuk ka asgjë në pritje.</EmptyState>;
  }
  return (
    <Box className='flex flex-col gap-2'>
      {waits.map((wait) => {
        const long = wait.daysWaiting >= LONG_WAIT_DAYS;
        return (
          <ListRow
            key={wait.id}
            tone={long ? 'danger' : undefined}
            title={<span className='block truncate'>{wait.waitingFor}</span>}
            meta={
              <span className='block truncate'>
                {[wait.detail, wait.project?.title]
                  .filter(Boolean)
                  .join(' · ') || '–'}
              </span>
            }
            trailing={
              <Text
                className={`shrink-0 text-base font-semibold tabular-nums ${long ? 'text-danger-fg' : 'text-default'}`}
              >
                {wait.daysWaiting}d
              </Text>
            }
          />
        );
      })}
    </Box>
  );
};

export default LongestWaitsList;
