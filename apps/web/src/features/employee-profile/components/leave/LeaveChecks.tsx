import { Box } from '@mantine/core';
import { IconAlertTriangle, IconCheck } from '@tabler/icons-react';
import { cx } from '@/components/common';
import type { CheckLine } from '../../shared/checkLines';

// The result lines of 6.4: a green tick or an amber mark, one short line
// each (Shto mungesë, Kërkesë për pushim).

export const CheckList = ({
  lines,
  className,
}: {
  lines: CheckLine[];
  className?: string;
}) => (
  <Box
    component='ul'
    aria-live='polite'
    className={cx(
      'm-0 flex list-none flex-col gap-2 p-0 text-[13.5px] leading-[1.45]',
      className,
    )}
  >
    {lines.map((l, i) => (
      <Box component='li' key={i} className='flex gap-2.5'>
        {l.ok ? (
          <IconCheck
            size={17}
            stroke={2.2}
            aria-label='Në rregull'
            className='mt-px flex-none text-success-solid'
          />
        ) : (
          <IconAlertTriangle
            size={17}
            stroke={2}
            aria-label='Kujdes'
            className='mt-px flex-none text-warning-solid'
          />
        )}
        <span>{l.text}</span>
      </Box>
    ))}
  </Box>
);
