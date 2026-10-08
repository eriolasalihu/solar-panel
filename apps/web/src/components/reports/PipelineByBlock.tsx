import { Box } from '@mantine/core';
import { BLOCK_BY_KEY, TONE_DOT_CLASSES } from '@/config';
import type { IBlockPipeline } from '@/interfaces';
import { formatEur, formatKw, pluralize } from '@/utils';

// Open pipeline value per block, as bars relative to the biggest block.
const PipelineByBlock = ({ blocks }: { blocks: IBlockPipeline[] }) => {
  const max = Math.max(1, ...blocks.map((b) => b.valueEur));
  return (
    <Box className='flex flex-col gap-4'>
      {blocks.map((b) => (
        <Box key={b.block}>
          <Box className='mb-1 flex items-baseline justify-between text-sm'>
            <span className='text-secondary'>
              {b.label}{' '}
              <span className='text-xs text-tertiary'>
                · {pluralize(b.deals, 'projekt', 'projekte')}
                {b.capacityKw > 0 && ` · ${formatKw(b.capacityKw)}`}
              </span>
            </span>
            <span className='font-semibold text-default'>
              {formatEur(b.valueEur)}
            </span>
          </Box>
          <Box className='h-2 w-full rounded-full bg-surface-muted'>
            <Box
              className={`h-2 rounded-full ${TONE_DOT_CLASSES[BLOCK_BY_KEY[b.block].tone]}`}
              style={{ width: `${(b.valueEur / max) * 100}%` }}
            />
          </Box>
        </Box>
      ))}
    </Box>
  );
};

export default PipelineByBlock;
