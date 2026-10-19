import { Box, Text } from '@mantine/core';
import { Card } from '@/components/common';
import { formatKw } from '@/utils';
import type { IProjectListItem } from '@/interfaces';
import ProjectCard from './ProjectCard';

type BoardColumnViewProps = {
  label: string;
  projects: IProjectListItem[];
  /** The phone shows the name in the picker above instead. */
  showHeader?: boolean;
};

/**
 * One column of the board: a muted lane with its name, a count chip and
 * the column's total power, then the cards.
 */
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
    className='flex flex-col gap-2 rounded-3xl p-2.5'
  >
    {showHeader && (
      <Box className='flex items-center gap-2 px-1.5 pb-1 pt-1'>
        <Text component='h3' className='text-sm font-semibold text-default'>
          {label}
        </Text>
        <span className='rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums text-secondary ring-1 ring-line'>
          {projects.length}
        </span>
        {projects.some((p) => p.capacityKw != null) && (
          <Text className='ml-auto text-[11px] tabular-nums text-tertiary'>
            {formatKw(
              projects.reduce((sum, p) => sum + (p.capacityKw ?? 0), 0),
            )}
          </Text>
        )}
      </Box>
    )}
    {projects.length === 0 ? (
      <Text className='rounded-xl border border-dashed border-line px-3 py-6 text-center text-xs text-tertiary'>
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
