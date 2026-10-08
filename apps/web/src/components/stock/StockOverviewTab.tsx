import { Box } from '@mantine/core';
import RecentActivityPanel from './RecentActivityPanel';
import StockOverviewKpis from './StockOverviewKpis';
import StockProductsPanel from './StockProductsPanel';
import StockTodoPanel from './StockTodoPanel';

/**
 * "Fillimi": what to do today first, then the four headline numbers, the
 * product list and what happened lately.
 */
const StockOverviewTab = () => (
  <Box className='flex flex-col gap-6'>
    <StockTodoPanel />
    <StockOverviewKpis />
    <StockProductsPanel />
    <RecentActivityPanel />
  </Box>
);

export default StockOverviewTab;
