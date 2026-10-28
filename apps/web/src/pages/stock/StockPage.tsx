import {
  ActionIcon,
  Badge,
  Box,
  Drawer,
  Group,
  Tabs,
  Text,
  Tooltip,
} from '@mantine/core';
import { IconHelpCircle, IconUsers } from '@tabler/icons-react';
import { useState, type ComponentType } from 'react';
import { useStockOverview } from '@/api/queries';
import { DpPageHeader, IconTile } from '@/components/common';
import {
  StockActionsProvider,
  StockDamagedTab,
  StockHeaderActions,
  StockHowTab,
  StockMovementsTab,
  StockProductsTab,
  StockRequestsTab,
  StockRolesTab,
  StockShipmentsTab,
  StockSiteTab,
} from '@/components/stock';
import { useStockPermissions, useStockTab } from '@/hooks';
import type { StockTab } from '@/interfaces';

const TAB_CONTENT: Record<StockTab, ComponentType> = {
  products: StockProductsTab,
  requests: StockRequestsTab,
  shipments: StockShipmentsTab,
  site: StockSiteTab,
  damaged: StockDamagedTab,
  movements: StockMovementsTab,
};

/** The side panels opened from the header: the guide, the roles (admin). */
type SidePanel = 'help' | 'roles' | null;

// The stock workspace: six tabs, each one kind of thing (products,
// requests, what is coming to the depot, what goes straight to a site,
// what is damaged, history), with how many need
// attention on the tab itself. Every action is in the header, once; the
// guide ("?") and, for admins, who may do what open on the side. Each tab
// loads its own data when opened; dialogs are shared through
// StockActionsProvider.
const StockPage = () => {
  const { isAdmin } = useStockPermissions();
  const { tabs, tab, setTab } = useStockTab();
  const { data: overview } = useStockOverview();
  const [side, setSide] = useState<SidePanel>(null);

  const current = tabs.find((t) => t.value === tab);
  // What needs someone, on the tab: low stock, waiting requests, shipments
  // on the way, damage waiting for a decision.
  // `says`: what the badge reads out, not a bare number.
  const counts: Partial<
    Record<StockTab, { n: number; urgent: boolean; says: string }>
  > = overview
    ? {
        products: {
          n: overview.belowMinimumCount,
          urgent: true,
          says: `${overview.belowMinimumCount} nën minimum`,
        },
        requests: {
          n: overview.pendingRequestCount,
          urgent: true,
          says: `${overview.pendingRequestCount} presin miratim`,
        },
        shipments: {
          n: overview.inTransitShipmentCount,
          urgent: false,
          says: `${overview.inTransitShipmentCount} në rrugë`,
        },
        site: {
          n: overview.siteShipmentCount,
          urgent: false,
          says: `${overview.siteShipmentCount} në rrugë për në terren`,
        },
        damaged: {
          n: overview.damagedReportCount,
          urgent: true,
          says: `${overview.damagedReportCount} presin vendim`,
        },
      }
    : {};

  return (
    <StockActionsProvider>
      {/* Only the open tab mounts, so only it fetches. */}
      <Tabs
        value={tab}
        onChange={(value) => value && setTab(value as StockTab)}
        keepMounted={false}
      >
        {/* The page's band: title, what the open tab is for, the actions,
            then the tabs, above the content. */}
        <Box className='-mx-4 -mt-4 mb-4 px-4 pt-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:pt-5'>
          <DpPageHeader
            title='Stoku'
            description={current?.intro}
            action={
              <Group gap='xs' wrap='nowrap' align='flex-start'>
                <StockHeaderActions
                  onRoles={isAdmin ? () => setSide('roles') : undefined}
                />
                <Tooltip label='Si punohet me stokun'>
                  <ActionIcon
                    size={36}
                    radius='xl'
                    variant='default'
                    aria-label='Ndihmë: si punohet me stokun'
                    onClick={() => setSide('help')}
                  >
                    <IconHelpCircle size={18} />
                  </ActionIcon>
                </Tooltip>
              </Group>
            }
          />
          <Tabs.List mt='md'>
            {tabs.map(({ value, label, icon: TabIcon }) => {
              const count = counts[value];
              return (
                <Tabs.Tab
                  key={value}
                  value={value}
                  leftSection={<TabIcon size={18} aria-hidden />}
                  rightSection={
                    count && count.n > 0 ? (
                      <Badge
                        size='sm'
                        circle
                        variant='light'
                        color={count.urgent ? 'warning' : 'info'}
                        aria-label={count.says}
                      >
                        {count.n}
                      </Badge>
                    ) : undefined
                  }
                >
                  {label}
                </Tabs.Tab>
              );
            })}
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

      <Drawer
        opened={side !== null}
        onClose={() => setSide(null)}
        position='right'
        size='xl'
        // Full screen on a phone; the header stays on top while the guide
        // scrolls under it.
        classNames={{
          content: 'max-sm:!w-full max-sm:!max-w-full',
          header:
            'sticky top-0 z-10 border-b border-line bg-surface/95 px-5 py-4 backdrop-blur',
          body: 'px-5 pt-4',
        }}
        title={
          <Box className='flex items-center gap-3'>
            <IconTile
              icon={side === 'roles' ? IconUsers : IconHelpCircle}
              tone='primary'
              size='md'
            />
            <Box>
              <Text className='text-lg font-semibold leading-tight text-default'>
                {side === 'roles'
                  ? 'Kush çka mund të bëjë'
                  : 'Si punohet me stokun'}
              </Text>
              <Text className='text-sm text-secondary'>
                {side === 'roles'
                  ? 'Roli i secilit në stok. Ndryshimi ruhet menjëherë.'
                  : 'Udhëzues i shkurtër, hap pas hapi.'}
              </Text>
            </Box>
          </Box>
        }
      >
        {side === 'help' && <StockHowTab />}
        {side === 'roles' && <StockRolesTab />}
      </Drawer>
    </StockActionsProvider>
  );
};

export default StockPage;
