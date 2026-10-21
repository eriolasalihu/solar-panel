import { Box } from '@mantine/core';
import { ENGINEER_PHASES } from '@/config';
import type { IEngineerProject } from '@/interfaces';
import { phasesDone } from '@/utils';

type PhaseBarProps = {
  project: Pick<IEngineerProject, 'phase' | 'finished'>;
  /** Only the current segment turns red: the late thing is now, not the past. */
  late?: boolean;
};

const segmentClass = (index: number, done: number, late: boolean) => {
  if (index < done) return 'bg-success-solid';
  if (index === done) return late ? 'bg-danger-solid' : 'bg-accent';
  return 'bg-line-strong';
};

/**
 * The 7 phases as rounded segments with small gaps: done green, current
 * sun yellow (red when late), the rest muted. Decorative only: the line
 * PhaseProgress writes under it carries the same facts for screen readers.
 */
const PhaseBar = ({ project, late = false }: PhaseBarProps) => {
  const done = phasesDone(project);
  return (
    <Box aria-hidden className='flex gap-1'>
      {ENGINEER_PHASES.map((p, i) => (
        <span
          key={p.phase}
          className={`h-2 flex-1 rounded-full ${segmentClass(i, done, late)}`}
        />
      ))}
    </Box>
  );
};

export default PhaseBar;
