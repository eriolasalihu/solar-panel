import { Box, Text } from '@mantine/core';
import { useStockUsers } from '@/api/queries';
import { STOCK_LOAD_ERRORS } from '@/config';
import { stockUserHeaders } from '@/config/tableHeaders';
import { useStockPermissions } from '@/hooks';
import { EmptyState } from '@/components/common';
import StockTable from './StockTable';

/** "Kush çka mund të bëjë" (admins only): each person's stock role. */
const StockRolesTab = () => {
  const { isAdmin } = useStockPermissions();
  const { data: users = [], isLoading, isError } = useStockUsers(isAdmin);

  return (
    <Box>
      <Text className='text-base text-secondary'>
        Kujdes: duhet të mbetet të paktën një administrator.
      </Text>
      <StockTable
        headers={stockUserHeaders}
        data={users}
        getRowKey={(u) => u.id}
        loading={isLoading}
        minWidth={720}
        emptyText={STOCK_LOAD_ERRORS.users}
        empty={
          !isError && (
            <EmptyState>Ende nuk ka persona me qasje në aplikacion.</EmptyState>
          )
        }
      />
    </Box>
  );
};

export default StockRolesTab;
