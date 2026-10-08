import { Box, Select, Text } from '@mantine/core';
import { useUpdateStockUserRole } from '@/api/queries';
import { STOCK_ROLE_DESCRIPTIONS, STOCK_ROLE_OPTIONS } from '@/config';
import type { IStockUser, StockRole } from '@/interfaces';

/** An admin's role picker for one person; saves as soon as it changes. */
const StockRoleSelect = ({ user }: { user: IStockUser }) => {
  const updateRole = useUpdateStockUserRole();
  const value = updateRole.isPending
    ? updateRole.variables.stockRole
    : user.stockRole;

  return (
    <Box className='ml-auto w-full max-w-[300px] md:ml-0'>
      <Select
        size='md'
        aria-label={`Çka mund të bëjë ${user.fullName}`}
        allowDeselect={false}
        data={STOCK_ROLE_OPTIONS}
        renderOption={({ option }) => (
          <Box className='py-1'>
            <Text className='text-base font-medium'>{option.label}</Text>
            <Text className='text-sm text-secondary'>
              {STOCK_ROLE_DESCRIPTIONS[option.value as StockRole]}
            </Text>
          </Box>
        )}
        value={value}
        disabled={updateRole.isPending}
        onChange={(v) => {
          const role = v as StockRole | null;
          if (role && role !== user.stockRole) {
            updateRole.mutate({ id: user.id, stockRole: role });
          }
        }}
      />
      <Text className='mt-1 text-left text-sm text-secondary'>
        {STOCK_ROLE_DESCRIPTIONS[value]}
      </Text>
    </Box>
  );
};

export default StockRoleSelect;
