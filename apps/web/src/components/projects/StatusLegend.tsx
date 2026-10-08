import { Box } from '@mantine/core';
import { PROJECT_STATUS_SENTENCES } from '@/config';
import { ProjectStatus } from '@/interfaces';
import ProjectStatusBadge from './ProjectStatusBadge';

/** Every project status with the sentence that explains it. */
const StatusLegend = () => (
  <Box component='dl' className='flex flex-col gap-3'>
    {Object.values(ProjectStatus).map((status) => (
      <Box
        key={status}
        className='flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4'
      >
        <dt className='sm:w-44 sm:shrink-0'>
          <ProjectStatusBadge status={status} />
        </dt>
        <dd className='text-base text-default'>
          {PROJECT_STATUS_SENTENCES[status]}
        </dd>
      </Box>
    ))}
  </Box>
);

export default StatusLegend;
