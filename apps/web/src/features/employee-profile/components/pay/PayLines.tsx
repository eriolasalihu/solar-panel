import { ActionIcon, Box, Tooltip } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { cx } from '@/components/common';
import { Empty } from '../ui';

export const PayEmptyLine = ({ children }: { children: string }) => (
  <Box className='border-t border-line py-4 text-body text-secondary'>
    <Empty>{children}</Empty>
  </Box>
);

export const PayLine = ({
  date,
  amount,
  why,
  cancelled,
  onCancel,
}: {
  date: string;
  amount: string;
  why: string;
  cancelled: boolean;
  onCancel?: () => void;
}) => (
  <Box className='flex gap-4 border-t border-line py-[15px]'>
    <Box
      component='span'
      className='shrink-0 basis-[96px] pt-0.5 text-[13.5px] text-secondary'
    >
      {date}
    </Box>
    <Box component='span' className='flex flex-1 flex-col gap-[3px]'>
      <Box
        component='span'
        className={cx(
          'text-[15px] font-bold text-default',
          cancelled && 'text-tertiary line-through',
        )}
      >
        {amount}
      </Box>
      <Box component='span' className='text-sub text-secondary'>
        {why}
      </Box>
    </Box>
    {onCancel && (
      <Tooltip label='Anulo këtë rresht'>
        <ActionIcon
          variant='subtle'
          color='neutral'
          aria-label='Anulo këtë rresht'
          onClick={onCancel}
        >
          <IconX size={16} />
        </ActionIcon>
      </Tooltip>
    )}
  </Box>
);
