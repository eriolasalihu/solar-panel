import { Box, Text } from '@mantine/core';
import {
  ENGINEER_PHASE_COUNT,
  PHASE_LABELS,
  PROJECT_CARD_TEXT,
} from '@/config';
import type { IEngineerProject } from '@/interfaces';
import { cx } from '@/components/common';
import { phasesDone } from '@/utils';
import { PhaseBar } from '@/components/engineer';

type PhaseProgressProps = {
  project: Pick<IEngineerProject, 'phase' | 'finished'>;
  late?: boolean;
  /** The list card's quieter line; the project page keeps it bold. */
  quiet?: boolean;
  /** Admin table/list size: a small grey line under the bar. */
  compact?: boolean;
};

/** "Faza 6 nga 7 · Kyçja (KEDS)", or all done. */
const stepLine = (p: PhaseProgressProps['project']) =>
  p.finished
    ? `Të ${ENGINEER_PHASE_COUNT} fazat të kryera`
    : `Faza ${phasesDone(p) + 1} nga ${ENGINEER_PHASE_COUNT} · ${PHASE_LABELS[p.phase]}`;

/**
 * The 7 segments with the step under them. The bar is hidden from screen
 * readers, so the line says what its colours say, lateness included.
 */
const PhaseProgress = ({
  project,
  late,
  quiet = false,
  compact = false,
}: PhaseProgressProps) => (
  <Box className={cx('flex flex-col', compact ? 'gap-1' : 'gap-2')}>
    <PhaseBar project={project} late={late} />
    <Text
      className={cx(
        compact ? 'text-xs' : 'text-base',
        quiet || compact ? 'text-secondary' : 'font-semibold text-default',
      )}
    >
      {stepLine(project)}
      {late && <span className='sr-only'>, {PROJECT_CARD_TEXT.late}</span>}
    </Text>
  </Box>
);

export default PhaseProgress;
