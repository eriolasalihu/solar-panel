import { Box, Text } from '@mantine/core';
import { Card } from '@/components/common';
import type { IProjectListItem } from '@/interfaces';
import ProjectCard from './ProjectCard';

type BoardColumnViewProps = {
  label: string;
  projects: IProjectListItem[];
  /** The phone shows the name in the picker above instead. */
  showHeader?: boolean;
};

/** One column of the board: its name and count, then the cards. */
const BoardColumnView = ({
  label,
  projects,
  showHeader = true,
}: BoardColumnViewProps) => (
  <Card
    component='section'
    muted
    padding='none'
    aria-label={`${label}: ${projects.length}`}
    className='flex flex-col gap-3 p-3'
  >
    {showHeader && (
      <Box className='flex items-center justify-between gap-2 px-1'>
        <Text component='h3' className='text-base font-bold text-default'>
          {label}
        </Text>
        <span className='rounded-full bg-surface px-2.5 py-0.5 text-sm font-semibold text-default ring-1 ring-line'>
          {projects.length}
        </span>
      </Box>
    )}
    {projects.length === 0 ? (
      <Text className='px-1 py-4 text-base text-secondary'>
        Asnjë projekt këtu.
      </Text>
    ) : (
      projects.map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))
    )}
  </Card>
);

export default BoardColumnView;
