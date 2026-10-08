import { Box } from '@mantine/core';
import { Card, EmptyState } from '@/components/common';
import { BLOCK_BY_KEY, TONE_DOT_CLASSES } from '@/config';
import type { DealPhase, PhaseBlock } from '@/interfaces';

/** At most this many dots per row; the number next to them stays exact. */
const MAX_DOTS = 8;

type DealsByPhaseCardProps = {
  phases: {
    phase: DealPhase;
    number: number;
    label: string;
    block: PhaseBlock;
    count: number;
  }[];
};

// Phases that have active deals, with one dot per deal in the block's colour.
const DealsByPhaseCard = ({ phases }: DealsByPhaseCardProps) => {
  if (phases.length === 0) {
    return <EmptyState>Nuk ka projekte aktive.</EmptyState>;
  }
  return (
    <Card padding='sm' className='flex flex-col gap-2.5'>
      {phases.map((p) => (
        <Box key={p.phase} className='flex items-center gap-3 text-sm'>
          <span className='w-5 text-xs text-secondary'>{p.number}</span>
          <span className='flex-1 text-default'>{p.label}</span>
          <span className='flex gap-1' aria-hidden>
            {Array.from({ length: Math.min(p.count, MAX_DOTS) }, (_, i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-full ${TONE_DOT_CLASSES[BLOCK_BY_KEY[p.block].tone]}`}
              />
            ))}
          </span>
          <span className='w-6 text-right font-semibold text-default'>
            {p.count}
          </span>
        </Box>
      ))}
    </Card>
  );
};

export default DealsByPhaseCard;
