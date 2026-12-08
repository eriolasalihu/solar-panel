import { Box } from '@mantine/core';
import type { ReactNode } from 'react';
import { IconFileText } from '@tabler/icons-react';
import { cx } from '@/components/common';
import { TONE_CLASSES } from '@/config';
import { SquarePill } from '../ui';

export const DocRow = ({
  name,
  sub,
  who,
  ok,
  action,
}: {
  name: string;
  sub: string | null;
  who: string;
  ok: boolean;
  action: ReactNode;
}) => (
  <Box className='flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-3.5'>
    <Box
      component='span'
      aria-hidden
      className={cx(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]',
        ok ? TONE_CLASSES.success : TONE_CLASSES.danger,
      )}
    >
      <IconFileText size={20} stroke={1.8} />
    </Box>
    <Box component='span' className='flex flex-[1_1_260px] flex-col gap-[3px]'>
      <Box component='span' className='text-body font-semibold'>
        {name}
      </Box>
      {sub && (
        <Box component='span' className='text-[13px] text-secondary'>
          {sub}
        </Box>
      )}
    </Box>
    <Box component='span' className='min-w-[170px] text-caption text-secondary'>
      {who}
    </Box>
    <SquarePill
      tone={ok ? 'success' : 'danger'}
      className='min-w-[76px] text-center'
    >
      {ok ? 'Në rregull' : 'Mungon'}
    </SquarePill>
    {action}
  </Box>
);
