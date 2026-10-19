import { Avatar, Box, Text, UnstyledButton } from '@mantine/core';
import { Link } from 'react-router-dom';
import { STAGE_BY_KEY } from '@/config';
import type { IProjectListItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { formatEuro, timeAgo } from '@/utils';

/**
 * "Lëvizjet e fundit": the projects changed last, like a bank's recent
 * transactions: initials, the name over "faza · kur", and its value (or
 * power) on the right. Each line opens the project.
 */
const RecentProjects = ({ projects }: { projects: IProjectListItem[] }) => (
  <Box component='ul' className='-mx-2 flex flex-col'>
    {projects.map((p) => (
      <Box component='li' key={p.id}>
        <UnstyledButton
          component={Link}
          to={projectPath(p.id)}
          className='flex min-h-[52px] w-full items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
        >
          <Avatar name={p.title} color='initials' radius='md' size={36} />
          <Box className='min-w-0 flex-1'>
            <Text className='truncate text-sm font-semibold text-default'>
              {p.title}
            </Text>
            <Text className='truncate text-xs text-secondary'>
              {STAGE_BY_KEY[p.stage].label} · {timeAgo(p.updatedAt)}
            </Text>
          </Box>
          <Text className='shrink-0 text-sm font-semibold tabular-nums text-default'>
            {p.valueEur != null
              ? formatEuro(p.valueEur)
              : p.capacityKw != null
                ? `${p.capacityKw} kW`
                : '–'}
          </Text>
        </UnstyledButton>
      </Box>
    ))}
  </Box>
);

export default RecentProjects;
