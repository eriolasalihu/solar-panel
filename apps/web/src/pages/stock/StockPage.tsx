import {
  ActionIcon,
  Box,
  Drawer,
  Group,
  SegmentedControl,
  Tabs,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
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
import { BackButton, cx, IconTile } from '@/components/common';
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

/** The line under the title, for each stock. */
const KIND_SAYS: Record<StockKind, string> = {
  normal: 'Malli në depo: çka ka, çka kërkohet dhe çka po vjen.',
  customs: 'Malli që pret në doganë, deri sa të zhdoganohet.',
  transport: 'Çdo lëvizje e materialit brenda Kosovës.',
};

/** The small heading on white, above the buttons. */
const KIND_PARTS: Record<StockKind, string> = {
  normal: 'Stoku normal',
  customs: 'Stoku doganor',
  transport: 'Transporti',
};

/** A part's card when nothing waits there. */
const TAB_CALM: Record<StockTab, string> = {
  products: 'Gjithçka mbi minimum',
  requests: 'Asnjë në pritje',
  shipments: 'Asgjë në rrugë',
  damaged: 'Asgjë për vendim',
  movements: 'Hyrje dhe dalje',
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
        {/* The page's top, after the project page: one card. A navy band
            with «Kthehu», the title and which stock; under it, on white,
            the stock's buttons, then (normal stock) its five parts as
            cards that open them, each saying what waits there. */}
        <Box
          component='header'
          className='mb-4 overflow-hidden rounded-card bg-surface shadow-card dark:ring-1 dark:ring-line lg:mb-5'
        >
          <Box className='flex flex-wrap items-center gap-x-6 gap-y-4 bg-navy px-5 py-5 text-on-navy sm:px-7 sm:py-6'>
            <BackButton variant='navy' className='-ml-2' />
            <Box className='min-w-0 flex-1'>
              <Title
                order={1}
                className='text-2xl font-extrabold leading-tight tracking-tight text-on-navy sm:text-[28px]'
              >
                Stoku
              </Title>
              <Text className='mt-1 text-sm text-on-navy/70'>
                {KIND_SAYS[kind]}
              </Text>
            </Box>
            {/* Which stock: the open one white on the band. */}
            <SegmentedControl
              size='sm'
              radius={13}
              aria-label='Cili stok'
              // On a phone it takes the band's width, the three side by side.
              fullWidth
              classNames={{
                // Forced (!): Mantine's own track and label colours would
                // otherwise win and hide the closed ones on the navy band.
                root: '!bg-on-navy/15 max-sm:w-full sm:!w-auto',
                indicator: '!bg-surface',
                label:
                  'px-2 py-1.5 !text-on-navy/80 hover:!text-on-navy data-[active]:!text-navy-fg sm:px-4',
              }}
              data={kinds.map(({ value, label, icon: KindIcon }) => ({
                value,
                label: (
                  <span className='flex items-center justify-center gap-1.5 text-sm sm:gap-2 sm:text-[15px]'>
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
          </Box>

          <Box className='px-3 pb-3 pt-3'>
            <Box className='flex flex-wrap items-center justify-between gap-3 px-0.5'>
              <Text className='text-[11px] font-bold uppercase tracking-wider text-tertiary'>
                {KIND_PARTS[kind]}
              </Text>
              {/* On a phone the buttons may take two lines, never squeezed. */}
              <Group
                gap='xs'
                className='max-sm:w-full max-sm:[&>.mantine-Button-root]:grow sm:flex-nowrap'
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
            </Box>
            {kind === 'normal' && (
              <Box
                role='tablist'
                aria-label='Pjesët e stokut'
                className='-mx-1 mt-3 flex gap-2.5 overflow-x-auto p-1 [scrollbar-width:none] sm:grid sm:grid-cols-5 [&::-webkit-scrollbar]:hidden'
              >
                {tabs.map(({ value, label, icon: TabIcon }) => {
                  const count = counts[value];
                  const open = value === tab;
                  const waits = Boolean(count && count.n > 0);
                  return (
                    <UnstyledButton
                      key={value}
                      role='tab'
                      aria-selected={open}
                      onClick={() => setTab(value)}
                      className={cx(
                        'flex min-w-[150px] flex-1 flex-col gap-1.5 rounded-xl px-3 py-2.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-w-0',
                        open
                          ? 'bg-primary-soft ring-2 ring-primary'
                          : 'bg-surface ring-1 ring-line hover:-translate-y-px hover:shadow-card',
                      )}
                    >
                      <span className='flex min-w-0 items-center gap-2'>
                        <TabIcon
                          size={18}
                          aria-hidden
                          className={cx(
                            'shrink-0',
                            open ? 'text-primary-fg' : 'text-secondary',
                          )}
                        />
                        <span
                          className={cx(
                            'min-w-0 truncate text-sm font-semibold leading-snug',
                            open ? 'text-primary-fg' : 'text-default',
                          )}
                        >
                          {label}
                        </span>
                      </span>
                      <span
                        className={cx(
                          'text-xs',
                          waits && count
                            ? count.urgent
                              ? 'font-semibold text-warning-fg'
                              : 'font-semibold text-info-fg'
                            : 'text-tertiary',
                        )}
                      >
                        {waits && count ? count.says : TAB_CALM[value]}
                      </span>
                    </UnstyledButton>
                  );
                })}
              </Box>
            )}
          </Box>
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
