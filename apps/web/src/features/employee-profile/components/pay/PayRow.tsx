import { Box } from '@mantine/core';
import { TextAction } from '../ui';
import { HIDDEN } from './payText';

/** "Paga bruto € •••• Shfaq" on Përmbledhje (8.1): never an amount. */
export const PayRow = ({ to }: { to: string }) => (
  <Box className='flex flex-wrap items-center gap-x-4 gap-y-1 py-[13px] text-body'>
    <Box component='span' className='shrink-0 basis-[180px] text-secondary'>
      Paga bruto
    </Box>
    <Box component='span' className='font-semibold tracking-[0.12em]'>
      {HIDDEN}
    </Box>
    <TextAction to={to} label='Shfaq pagën te Paga dhe bonuset'>
      Shfaq
    </TextAction>
  </Box>
);
