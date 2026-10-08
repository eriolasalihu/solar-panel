import { Box } from '@mantine/core';
import { ENGINEER_PHASES } from '@/config';
import type { IEngineerProject } from '@/interfaces';
import { phaseLine, phasesDone } from '@/utils';

type PhaseBarProps = {
  project: Pick<IEngineerProject, 'phase' | 'finished'>;
  /** Done and current turn red: something is late. */
  late?: boolean;
};

const segmentClass = (index: number, done: number, late: boolean) => {
  if (index < done) return late ? 'bg-danger-solid' : 'bg-navy';
  if (index === done) return late ? 'bg-danger-solid' : 'bg-accent';
  return 'bg-line';
};

/**
 * The 7 phases as rounded segments: done navy, current yellow, the rest
 * grey. "E kuqja do të thotë që diçka vonohet."
 */
const PhaseBar = ({ project, late = false }: PhaseBarProps) => {
  const done = phasesDone(project);
  return (
    <Box
      role='img'
      aria-label={`${phaseLine(project)}${late ? ', vonohet' : ''}`}
      className='flex gap-1'
    >
      {ENGINEER_PHASES.map((p, i) => (
        <span
          key={p.phase}
          className={`h-2.5 flex-1 rounded-full ${segmentClass(i, done, late)}`}
        />
      ))}
    </Box>
  );
};

export default PhaseBar;
