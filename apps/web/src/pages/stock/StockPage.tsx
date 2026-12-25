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
import { useContext, useState, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { useStockOverview } from '@/api/queries';
import {
  BackButton,
  cx,
  IconTile,
  TopBarCenterSlot,
} from '@/components/common';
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

/** What a part's pill reads out when nothing waits there. */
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

type KindSwitchProps = {
  kinds: typeof STOCK_KINDS;
  kind: StockKind;
  onChange: (kind: StockKind) => void;
  /** In the dark top bar (from a tablet up), else on the phone's band. */
  inBar?: boolean;
};

/** Which stock: the open one white, the others light on navy. */
const KindSwitch = ({
  kinds,
  kind,
  onChange,
  inBar = false,
}: KindSwitchProps) => (
  <SegmentedControl
    size='sm'
    radius={13}
    aria-label='Cili stok'
    // On a phone it takes the band's width, the three side by side.
    fullWidth={!inBar}
    classNames={{
      // Forced (!): Mantine's own track and label colours would
      // otherwise win and hide the closed ones on the navy.
      root: inBar
        ? '!bg-sidebar-hover p-1 ring-1 ring-on-sidebar/10'
        : '!bg-on-navy/15 max-sm:order-last max-sm:w-full sm:!w-auto',
      indicator: '!bg-surface',
      // The reference's switch has no thin lines between the closed ones.
      control: inBar ? 'before:!hidden' : undefined,
      label: cx(
        'py-1.5 !text-on-navy/80 hover:!text-on-navy data-[active]:!text-navy-fg',
        inBar ? 'px-3 lg:px-5' : 'px-2 sm:px-4',
      ),
    }}
    data={kinds.map(({ value, label, icon: KindIcon }) => ({
      value,
      label: (
        <span className='flex items-center justify-center gap-1.5 text-sm sm:gap-2'>
          <KindIcon
            size={16}
            aria-hidden
            // In the bar on a tablet the names alone, so it fits.
            className={cx('min-w-[16px] shrink-0', inBar && 'max-lg:hidden')}
          />
          {label}
        </span>
      ),
    }))}
    value={kind}
    onChange={(v) => onChange(v as StockKind)}
  />
);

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
  // From a tablet up the app's dark top bar has a middle for which stock
  // (Stoku reference); the navy band below is then only for phones.
  const barCenter = useContext(TopBarCenterSlot);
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
  // The number on each part's pill (Stoku reference): how many products,
  // then what waits (requests to approve, shipments on the way, damage to
  // decide). `says`: what the pill reads out, not a bare number.
  type Chip = { n: number; tone: 'warning' | 'info' | 'neutral'; says: string };
  const waiting = (n: number, tone: Chip['tone'], says: string): Chip => ({
    n,
    tone: n > 0 ? tone : 'neutral',
    says,
  });
  const chips: Partial<Record<StockTab, Chip>> = overview
    ? {
        products: {
          n: overview.productCount,
          tone: 'neutral',
          says: `${overview.productCount} produkte, ${overview.belowMinimumCount} nën minimum`,
        },
        requests: waiting(
          overview.pendingRequestCount,
          'warning',
          `${overview.pendingRequestCount} presin miratim`,
        ),
        shipments: waiting(
          overview.inTransitShipmentCount,
          'info',
          `${overview.inTransitShipmentCount} në rrugë`,
        ),
        damaged: waiting(
          overview.damagedReportCount,
          'warning',
          `${overview.damagedReportCount} presin vendim`,
        ),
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
        {/* The page's top (Stoku reference): a slim navy band with
            «Kthehu», the title and which stock; under it the normal
            stock's five parts as one white row of pills, each with what
            waits there, and the stock's buttons on the right. */}
        <Box component='header' className='mb-4 flex flex-col gap-3 lg:mb-5'>
          {barCenter && (
            <>
              {/* From a tablet up: which stock in the middle of the dark
                  top bar; the page's title is read out here. */}
              {createPortal(
                <KindSwitch
                  kinds={kinds}
                  kind={kind}
                  onChange={setKind}
                  inBar
                />,
                barCenter,
              )}
              <Box className='sr-only max-md:hidden'>
                <Title order={1}>Stoku</Title>
                <Text>{KIND_SAYS[kind]}</Text>
              </Box>
            </>
          )}
          {/* One slim row, like the reference's bar: the title on the
              left, which stock in the middle, help on the right. Under the
              dark top bar only on a phone. */}
          <Box
            className={cx(
              'flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-card bg-navy px-4 py-2.5 text-on-navy shadow-card sm:px-5',
              barCenter && 'md:hidden',
            )}
          >
            <BackButton variant='navy' className='-ml-1' />
            <Box className='min-w-0 flex-1'>
              <Title
                order={1}
                className='text-lg font-bold leading-tight text-on-navy'
              >
                Stoku
              </Title>
              {/* What this stock is, read out with the title. */}
              <Text className='sr-only'>{KIND_SAYS[kind]}</Text>
            </Box>
            {/* Which stock: the open one white on the band. */}
            <KindSwitch kinds={kinds} kind={kind} onChange={setKind} />
            <Box className='flex justify-end lg:flex-1'>
              <Tooltip label='Si punohet me stokun'>
                <ActionIcon
                  size={36}
                  radius={13}
                  variant='subtle'
                  className='!text-on-navy/80 hover:!bg-on-navy/10 hover:!text-on-navy'
                  aria-label='Ndihmë: si punohet me stokun'
                  onClick={() => setHelpOpen(true)}
                >
                  <IconHelpCircle size={20} />
                </ActionIcon>
              </Tooltip>
            </Box>
          </Box>

          {/* The pills keep their full width; when the buttons don't fit
              beside them they move to the next line, on the right. */}
          <Box className='flex flex-wrap items-center justify-between gap-3'>
            {kind === 'normal' ? (
              <Box
                role='tablist'
                aria-label='Pjesët e stokut'
                className='flex max-w-full gap-1 overflow-x-auto rounded-[16px] bg-surface p-1 shadow-card [scrollbar-width:none] dark:ring-1 dark:ring-line [&::-webkit-scrollbar]:hidden'
              >
                {tabs.map(({ value, label, icon: TabIcon }) => {
                  const count = chips[value];
                  const open = value === tab;
                  return (
                    <UnstyledButton
                      key={value}
                      role='tab'
                      aria-selected={open}
                      aria-label={`${label}, ${count?.says ?? TAB_CALM[value]}`}
                      onClick={() => setTab(value)}
                      className={cx(
                        'flex h-9 shrink-0 items-center gap-2 rounded-[12px] px-3 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                        open
                          ? 'bg-navy text-on-navy shadow-card'
                          : 'text-default hover:bg-surface-hover',
                      )}
                    >
                      <TabIcon size={17} aria-hidden className='shrink-0' />
                      <span className='whitespace-nowrap'>{label}</span>
                      {count && (
                        <span
                          aria-hidden
                          className={cx(
                            'min-w-[22px] rounded-full px-1.5 py-px text-center text-[11.5px] font-bold tabular-nums',
                            open
                              ? 'bg-on-navy/20 text-on-navy'
                              : count.tone === 'warning'
                                ? 'bg-warning-soft text-warning-fg'
                                : count.tone === 'info'
                                  ? 'bg-info-soft text-info-fg'
                                  : 'bg-surface-muted text-secondary',
                          )}
                        >
                          {count.n}
                        </span>
                      )}
                    </UnstyledButton>
                  );
                })}
              </Box>
            ) : (
              <Text className='text-[11px] font-bold uppercase tracking-wider text-tertiary'>
                {KIND_PARTS[kind]}
              </Text>
            )}
            {/* On a phone the buttons may take two lines, never squeezed. */}
            <Group
              gap='xs'
              className='ml-auto max-sm:w-full max-sm:[&>.mantine-Button-root]:grow sm:flex-nowrap'
            >
              {kind === 'transport' ? (
                <TransportHeaderActions />
              ) : (
                <StockHeaderActions customs={kind === 'customs'} />
              )}
              {/* Under the dark top bar the guide opens from here, a
                  square beside «…» (on a phone it stays on the band). */}
              {barCenter && (
                <Tooltip label='Si punohet me stokun'>
                  <ActionIcon
                    size={36}
                    radius={13}
                    variant='default'
                    className='max-md:!hidden'
                    aria-label='Ndihmë: si punohet me stokun'
                    onClick={() => setHelpOpen(true)}
                  >
                    <IconHelpCircle size={18} aria-hidden />
                  </ActionIcon>
                </Tooltip>
              )}
            </Group>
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
