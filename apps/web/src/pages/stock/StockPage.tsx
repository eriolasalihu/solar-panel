import {
  ActionIcon,
  Badge,
  Box,
  Drawer,
  Group,
  SegmentedControl,
  Tabs,
  Text,
  Tooltip,
} from '@mantine/core';
import {
  IconBuildingBank,
  IconBuildingWarehouse,
  IconHelpCircle,
  IconTruck,
  type Icon,
} from '@tabler/icons-react';
import { useState, type ComponentType } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStockOverview } from '@/api/queries';
import { DpPageHeader, IconTile } from '@/components/common';
import { TONE_DOT_CLASSES } from '@/config';
import {
  CustomsStockTab,
  StockActionsProvider,
  StockDamagedTab,
  StockHeaderActions,
  StockHowTab,
  StockMovementsTab,
  StockProductsTab,
  StockRequestsTab,
  StockShipmentsTab,
} from '@/components/stock';
import {
  TransportBoard,
  TransportHeaderActions,
} from '@/features/transporti/components';
import { useTransportiMe } from '@/features/transporti/queries';
import { useStockTab } from '@/hooks';
import type { StockTab } from '@/interfaces';

type StockKind = 'normal' | 'customs' | 'transport';

const STOCK_KINDS: { value: StockKind; label: string; icon: Icon }[] = [
  { value: 'normal', label: 'Normal', icon: IconBuildingWarehouse },
  { value: 'customs', label: 'Doganor', icon: IconBuildingBank },
  { value: 'transport', label: 'Transporti', icon: IconTruck },
];

/** ?stoku=… for each kind ("normal" has none). */
const KIND_PARAM: Record<StockKind, string | null> = {
  normal: null,
  customs: 'doganor',
  transport: 'transporti',
};

const TAB_CONTENT: Record<StockTab, ComponentType> = {
  products: StockProductsTab,
  requests: StockRequestsTab,
  shipments: StockShipmentsTab,
  damaged: StockDamagedTab,
  movements: StockMovementsTab,
};

// The stock workspace. On top, which stock: the normal one or the customs
// one ("Stoku doganor", only a place for now: what it holds and how goods
// move from it to the normal stock is still being decided). The normal
// stock has five tabs, each one kind of thing (products,
// requests, what is coming to the depot, what is damaged, history), with how many need
// attention on the tab itself. Every action is in the header, once; the
// guide ("?") opens on the side (who may do what is on "Përdoruesit"). Each tab
// loads its own data when opened; dialogs are shared through
// StockActionsProvider.
const StockPage = () => {
  const { tabs, tab, setTab } = useStockTab();
  const { data: overview } = useStockOverview();
  const [helpOpen, setHelpOpen] = useState(false);
  // In the address (?stoku=doganor), so a link to a tab (a notification's
  // ?tab=requests) always lands on the normal stock.
  // Transporti (behind TRANSPORTI_V1) shows only to who plans or sees costs.
  const [params, setParams] = useSearchParams();
  const { on: transportOn, me } = useTransportiMe();
  const showTransport = transportOn && (me.can.plan || me.can.seeCost);
  const kinds = STOCK_KINDS.filter(
    (k) => k.value !== 'transport' || showTransport,
  );
  const asked = params.get('stoku');
  const kind: StockKind =
    asked === 'doganor'
      ? 'customs'
      : asked === 'transporti' && showTransport
        ? 'transport'
        : 'normal';
  const setKind = (next: StockKind) => {
    const param = KIND_PARAM[next];
    setParams(param ? { stoku: param } : {}, { replace: true });
  };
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
            // Between a phone and a wide screen the buttons do not fit
            // beside the title and the switch: they go under them.
            className='sm:max-xl:!flex-col'
            // Which stock, right by the title: a small switch, the open one
            // white on the soft track.
            aside={
              <SegmentedControl
                size='sm'
                radius={13}
                aria-label='Cili stok'
                classNames={{ label: 'px-4 py-1.5' }}
                data={kinds.map(({ value, label, icon: KindIcon }) => ({
                  value,
                  label: (
                    <span className='flex items-center gap-2 text-[15px]'>
                      <KindIcon
                        size={17}
                        aria-hidden
                        className='min-w-[17px] shrink-0'
                      />
                      {label}
                    </span>
                  ),
                }))}
                value={kind}
                onChange={(v) => setKind(v as StockKind)}
              />
            }
            action={
              <Group
                gap='xs'
                wrap='nowrap'
                align='flex-start'
                className='max-sm:w-full'
              >
                {kind === 'transport' ? (
                  <TransportHeaderActions />
                ) : (
                  <StockHeaderActions customs={kind === 'customs'} />
                )}
                <Tooltip label='Si punohet me stokun'>
                  <ActionIcon
                    size={36}
                    radius='xl'
                    variant='default'
                    aria-label='Ndihmë: si punohet me stokun'
                    onClick={() => setHelpOpen(true)}
                  >
                    <IconHelpCircle size={18} />
                  </ActionIcon>
                </Tooltip>
              </Group>
            }
          />
          {kind === 'normal' && (
            // On a phone the five share the width: the open one with its
            // name, the others as icons (a dot when something waits), so
            // nothing scrolls.
            <Tabs.List mt='md' className='max-sm:w-full'>
              {tabs.map(({ value, label, icon: TabIcon }) => {
                const count = counts[value];
                const open = value === tab;
                const waits = Boolean(count && count.n > 0);
                return (
                  <Tabs.Tab
                    key={value}
                    value={value}
                    className={
                      open
                        ? 'max-sm:flex-[2_1_auto] max-sm:px-3'
                        : 'max-sm:flex-1 max-sm:px-0 max-sm:[&>[data-position=left]]:!me-0'
                    }
                    leftSection={
                      <span className='relative inline-flex'>
                        <TabIcon size={18} aria-hidden />
                        {waits && !open && count && (
                          <span
                            aria-hidden
                            className={`absolute -right-1 -top-0.5 h-2 w-2 rounded-full ring-2 ring-surface sm:hidden ${
                              TONE_DOT_CLASSES[
                                count.urgent ? 'warning' : 'info'
                              ]
                            }`}
                          />
                        )}
                      </span>
                    }
                    rightSection={
                      waits && count ? (
                        <Badge
                          size='sm'
                          circle
                          variant='light'
                          color={count.urgent ? 'warning' : 'info'}
                          aria-label={count.says}
                          className={open ? undefined : 'max-sm:hidden'}
                        >
                          {count.n}
                        </Badge>
                      ) : undefined
                    }
                  >
                    <span className={open ? undefined : 'max-sm:sr-only'}>
                      {label}
                    </span>
                    {/* The badge is hidden on a phone's icon tabs: its words
                        are read here instead. */}
                    {waits && count && !open && (
                      <span className='sr-only sm:hidden'>, {count.says}</span>
                    )}
                  </Tabs.Tab>
                );
              })}
            </Tabs.List>
          )}
        </Box>
        {kind === 'normal' ? (
          tabs.map(({ value }) => {
            const Content = TAB_CONTENT[value];
            return (
              <Tabs.Panel key={value} value={value}>
                <Content />
              </Tabs.Panel>
            );
          })
        ) : kind === 'transport' ? (
          <TransportBoard />
        ) : (
          <CustomsStockTab />
        )}
      </Tabs>

      <Drawer
        opened={helpOpen}
        onClose={() => setHelpOpen(false)}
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
            <IconTile icon={IconHelpCircle} tone='primary' size='md' />
            <Box>
              <Text className='text-lg font-semibold leading-tight text-default'>
                Si punohet me stokun
              </Text>
              <Text className='text-sm text-secondary'>
                Udhëzues i shkurtër, hap pas hapi.
              </Text>
            </Box>
          </Box>
        }
      >
        <StockHowTab />
      </Drawer>
    </StockActionsProvider>
  );
};

export default StockPage;
