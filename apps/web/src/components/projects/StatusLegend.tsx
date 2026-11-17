import { Box } from '@mantine/core';
import { PROJECT_STATUS_SENTENCES } from '@/config';
import { ProjectStatus } from '@/interfaces';
import { ProjectStatusBadge } from '@/components/projects';

/** Every project status as a small pill with the sentence that explains it. */
const StatusLegend = () => (
  <Box component='dl' className='flex flex-col gap-2'>
    {Object.values(ProjectStatus).map((status) => (
      <Box
        key={status}
        className='flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3'
      >
        <dt className='sm:w-36 sm:shrink-0'>
          <ProjectStatusBadge status={status} size='sm' />
        </dt>
        <dd className='text-sm text-secondary'>
          {PROJECT_STATUS_SENTENCES[status]}
        </dd>
      </Box>
    ))}
  </Box>
);

export default StatusLegend;
