import { Tabs, Text } from '@mantine/core';
import type { ComponentType } from 'react';
import { Callout, DpPageHeader } from '@/components/common';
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

  return (
    <StockActionsProvider>
      <DpPageHeader
        title='Stoku'
        description='Këtu shihni çka ka në depo, kush kërkon material dhe çka po vjen.'
        action={<StockHeaderActions />}
      />

      <Tabs
        mt='lg'
        value={tab}
        onChange={(value) => value && setTab(value as StockTab)}
        classNames={{
          list: '!flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          tab: 'min-h-[52px] whitespace-nowrap px-4 text-base font-semibold',
        }}
      >
        <Tabs.List>
          {tabs.map(({ value, label, icon: TabIcon }) => (
            <Tabs.Tab
              key={value}
              value={value}
              leftSection={<TabIcon size={22} aria-hidden />}
            >
              {label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        {tabs.map(({ value, intro, introCallout, icon: TabIcon }) => {
          const Content = TAB_CONTENT[value];
          return (
            <Tabs.Panel key={value} value={value} pt='lg'>
              {/* One sentence saying what this tab is for. */}
              {introCallout !== false && (
                <Callout tone='primary' icon={TabIcon} className='mb-5'>
                  <Text className='text-lg'>{intro}</Text>
                </Callout>
              )}
              <Content />
            </Tabs.Panel>
          );
        })}
      </Tabs>
    </StockActionsProvider>
  );
};

export default StockPage;
