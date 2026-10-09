import { Box, Tabs } from '@mantine/core';
import type { ComponentType } from 'react';
import { DpPageHeader } from '@/components/common';
import {
  StockActionsProvider,
  StockDamagedTab,
  StockHeaderActions,
  StockHowTab,
  StockMovementsTab,
  StockOverviewTab,
  StockProductsTab,
  StockRequestsTab,
  StockRolesTab,
  StockShipmentsTab,
} from '@/components/stock';
import { useStockPermissions, useStockTab } from '@/hooks';
import type { StockTab } from '@/interfaces';

const TAB_CONTENT: Record<StockTab, ComponentType> = {
  overview: StockOverviewTab,
  products: StockProductsTab,
  requests: StockRequestsTab,
  shipments: StockShipmentsTab,
  damaged: StockDamagedTab,
  movements: StockMovementsTab,
  how: StockHowTab,
  roles: StockRolesTab,
};

// The stock workspace. Each tab loads its own data when opened; dialogs
// are shared through StockActionsProvider.
const StockPage = () => {
  const { isAdmin } = useStockPermissions();
  const { tabs, tab, setTab } = useStockTab(isAdmin);

  const current = tabs.find((t) => t.value === tab);

  return (
    <StockActionsProvider>
      <Tabs
        value={tab}
        onChange={(value) => value && setTab(value as StockTab)}
        classNames={{
          list: '!flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          tab: 'min-h-[44px] whitespace-nowrap px-3 text-sm font-medium text-secondary data-[active=true]:text-primary-fg',
        }}
      >
        {/* The page's band: title, what the open tab is for, the actions,
            then the tabs, white from edge to edge above the content. */}
        <Box className='-mx-4 -mt-4 mb-4 bg-surface px-4 pt-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:pt-5'>
          <DpPageHeader
            title='Stoku'
            description={current?.intro}
            action={<StockHeaderActions />}
          />
          <Tabs.List mt='md'>
            {tabs.map(({ value, label, icon: TabIcon }) => (
              <Tabs.Tab
                key={value}
                value={value}
                leftSection={<TabIcon size={18} aria-hidden />}
              >
                {label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Box>
        {tabs.map(({ value }) => {
          const Content = TAB_CONTENT[value];
          return (
            <Tabs.Panel key={value} value={value}>
              <Content />
            </Tabs.Panel>
          );
        })}
      </Tabs>
    </StockActionsProvider>
  );
};

export default StockPage;
