import { Box, Text } from '@mantine/core';
import type { ICompanyReport } from '@/interfaces';
import CountBars from './CountBars';

const percent = (value: number | null) =>
  value === null ? '—' : `${Math.round(value)}%`;

/**
 * "Rruga e klientit": requests → visits → offers → contracts this week,
 * then how many requests became contracts against the 4-week average.
 */
const FunnelBars = ({ sales }: { sales: ICompanyReport['sales'] }) => (
  <Box>
    <CountBars items={sales.funnel} empty='Asnjë kërkesë këtë javë.' />
    <Text className='mt-4 border-t border-line pt-3 text-sm text-secondary'>
      Nga kërkesa te kontrata:{' '}
      <span className='font-semibold text-default'>
        {percent(sales.conversion)}
      </span>{' '}
      · mesatarja e 4 javëve:{' '}
      <span className='font-semibold text-default'>
        {percent(sales.conversionAverage)}
      </span>
    </Text>
  </Box>
);

export default FunnelBars;
