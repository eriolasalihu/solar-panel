import { Box } from '@mantine/core';
import RecentActivityPanel from './RecentActivityPanel';
import StockOverviewKpis from './StockOverviewKpis';
import StockTodoPanel from './StockTodoPanel';

/**
 * "Fillimi": the four headline numbers, what to do today, then what
 * happened lately. The products have their own tab, so they aren't
 * repeated here.
 */
const StockOverviewTab = () => (
  <Box className='flex flex-col gap-4'>
    <StockOverviewKpis />
    <StockTodoPanel />
    <RecentActivityPanel />
  </Box>
);

export default StockOverviewTab;
