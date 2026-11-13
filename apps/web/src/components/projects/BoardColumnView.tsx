import { Box, Text } from '@mantine/core';
import { Card } from '@/components/common';
import { cx } from '@/components/common/cx';
import { formatKw } from '@/utils';
import type { IProjectListItem } from '@/interfaces';
import ProjectCard from './ProjectCard';

type BoardColumnViewProps = {
  label: string;
  projects: IProjectListItem[];
  /** The column's place among the five (0 = first): its dot gets darker. */
  index?: number;
};

/** The five stages' dots: from a light blue (the request) to the darkest. */
const DOTS = [
  'bg-primary/30',
  'bg-primary/50',
  'bg-primary/75',
  'bg-primary',
  'bg-navy',
];

/** "Asnjë projekt këtu.": an empty column, on the board and on a phone. */
export const EmptyColumn = () => (
  <Text className='rounded-tile border border-dashed border-line-strong px-3 py-7 text-center text-sub text-tertiary'>
    Asnjë projekt këtu.
  </Text>
);

/**
 * One column of the board: a muted lane with its dot, name, a count chip
 * and the column's total power, then the cards.
 */
const BoardColumnView = ({
  label,
  projects,
  index = 0,
}: BoardColumnViewProps) => (
  <Card
    component='section'
    muted
    padding='none'
    aria-label={`${label}: ${projects.length}`}
    className='flex flex-col gap-3 !rounded-card !bg-surface-sunken p-3'
  >
    <Box className='flex items-center gap-2 px-1.5 pb-0.5 pt-1.5'>
      <span
        aria-hidden
        className={cx(
          'h-2.5 w-2.5 shrink-0 rounded-full',
          DOTS[index] ?? DOTS[0],
        )}
      />
      <Text
        component='h3'
        className='min-w-0 truncate text-[15px] font-bold text-default'
      >
        {label}
      </Text>
      <span className='flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full bg-surface px-1.5 text-xs font-bold tabular-nums text-default shadow-card dark:ring-1 dark:ring-line'>
        {projects.length}
      </span>
      {projects.some((p) => p.capacityKw != null) && (
        <Text className='ml-auto shrink-0 whitespace-nowrap text-caption font-medium tabular-nums text-secondary'>
          {formatKw(projects.reduce((sum, p) => sum + (p.capacityKw ?? 0), 0))}
        </Text>
      )}
    </Box>
    {projects.length === 0 ? (
      <EmptyColumn />
    ) : (
      projects.map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))
    )}
  </Card>
);

export default BoardColumnView;
