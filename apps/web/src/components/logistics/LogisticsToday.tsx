import { Box } from '@mantine/core';
import {
  IconAlertTriangle,
  IconHandFinger,
  IconPackageExport,
  IconTruckDelivery,
} from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { useShipments, useStockProducts } from '@/api/queries';
import { DpPageHeader, StatCard } from '@/components/common';
import { MyTasks } from '@/components/dashboard';
import { StockActionsProvider } from '@/components/stock';
import { isShort, REQUEST_AGE } from '@/config';
import { useRequestQueues } from '@/hooks';
import {
  ShipmentStatus,
  StockStatus,
  type StockRequestQueue,
} from '@/interfaces';
import {
  RequestQueue,
  ShortagesPanel,
  StockArrivals,
} from '@/components/logistics';
import {
  MyFazatCard,
  SotPhoneSwitch,
  type SotPhoneView,
} from '@/features/fazat/components';
import { TransportSotCards } from '@/features/transporti/components';

/** A tile's note when it is a problem: red words, the number stays ink. */
const Alert = ({ children }: { children: ReactNode }) => (
  <span className='font-medium text-danger-fg'>{children}</span>
);

// 'nearest' for the request list: no jump when it is already on screen.
const scrollToId = (id: string, block: ScrollLogicalPosition = 'start') =>
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block });

/**
 * A tile's number and note before its data is in: a dash, not a "0" that
 * reads as "all clear" while loading or after a failed load.
 */
const unknown = (query: { isLoading: boolean; isError: boolean }) =>
  query.isLoading || query.isError
    ? {
        value: '–',
        note: query.isError ? 'nuk u ngarkua' : 'duke u ngarkuar…',
        tone: 'neutral' as const,
      }
    : null;

/**
 * Sot for the stock manager (Besi): four numbers (what waits for him,
 * what waits to be picked up, what is short, what is on its way), the
 * request list they pick, and beside it his tasks, the arrivals and the
 * shortages. Nothing about projects or the field.
 */
const LogisticsToday = () => {
  const lists = useRequestQueues();
  const productsQuery = useStockProducts();
  const shipmentsQuery = useShipments();
  const products = productsQuery.data ?? [];
  const shipments = shipmentsQuery.data ?? [];
  const [queue, setQueue] = useState<StockRequestQueue>('pending');
  const [phone, setPhone] = useState<SotPhoneView>('detyrat');
  const tasksOnly = phone === 'detyrat' ? '' : 'max-sm:hidden';
  // A tile opens its tab and brings the list into view (on a phone it
  // is below the tiles).
  const showQueue = (q: StockRequestQueue) => {
    setQueue(q);
    scrollToId('sot-kerkesat', 'nearest');
  };
  const pending = lists.pending.length;
  // Waiting REQUEST_AGE.lateDays or more (the rows' red): the only thing
  // on the first card worth red.
  const old = lists.oldPending.length;
  const out = products.filter((p) => p.status === StockStatus.OUT).length;
  const short = products.filter(isShort).length;
  // To the depot: a site's goods never pass through it.
  const coming = shipments.filter(
    (s) => s.status === ShipmentStatus.IN_TRANSIT && s.project === null,
  ).length;
  const requestsUnknown = unknown(lists);
  const productsUnknown = unknown(productsQuery);
  const shipmentsUnknown = unknown(shipmentsQuery);

  return (
    <StockActionsProvider>
      <Box className='flex flex-col gap-5'>
        <DpPageHeader title='Sot' />
        <SotPhoneSwitch value={phone} onChange={setPhone} />
        <Box
          className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-4 ${tasksOnly}`}
        >
          <StatCard
            layout='tile'
            icon={IconHandFinger}
            label='Për miratim'
            value={requestsUnknown?.value ?? pending}
            note={
              requestsUnknown?.note ??
              (old > 0 ? (
                <Alert>
                  {old} presin {REQUEST_AGE.lateDays}+ ditë
                </Alert>
              ) : pending > 0 ? (
                'presin përgjigjen tuaj'
              ) : (
                'asnjë nuk pret'
              ))
            }
            tone={requestsUnknown?.tone ?? (old > 0 ? 'danger' : 'primary')}
            onClick={() => showQueue('pending')}
          />
          <StatCard
            layout='tile'
            icon={IconPackageExport}
            label='Ende në depo'
            value={requestsUnknown?.value ?? lists.approved.length}
            note={requestsUnknown?.note ?? 'të miratuara, pa u marrë'}
            tone={requestsUnknown?.tone ?? 'primary'}
            onClick={() => showQueue('approved')}
          />
          <StatCard
            layout='tile'
            icon={IconAlertTriangle}
            label='Mungesa'
            value={productsUnknown?.value ?? short}
            note={
              productsUnknown?.note ??
              (out > 0 ? <Alert>{out} kanë mbaruar fare</Alert> : 'nën minimum')
            }
            tone={
              productsUnknown?.tone ??
              (out > 0 ? 'danger' : short > 0 ? 'warning' : 'neutral')
            }
            onClick={() => scrollToId('sot-mungesat')}
          />
          <StatCard
            layout='tile'
            icon={IconTruckDelivery}
            label='Malli që vjen'
            value={shipmentsUnknown?.value ?? coming}
            note={shipmentsUnknown?.note ?? 'dërgesa në rrugë'}
            tone={shipmentsUnknown?.tone ?? 'info'}
            onClick={() => scrollToId('sot-malli')}
          />
        </Box>
        {/* Transporti: "Ngarko sot" and the requests without a plan. */}
        <Box className={`contents ${tasksOnly}`}>
          <TransportSotCards />
        </Box>
        {/* Fazat: the supplies phases wait for from me. */}
        <Box
          className={phone === 'fazat' ? 'contents' : 'contents max-sm:hidden'}
        >
          <MyFazatCard />
        </Box>
        <Box
          className={`grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px] ${tasksOnly}`}
        >
          <Box id='sot-kerkesat' className='scroll-mt-20'>
            <RequestQueue queue={queue} onQueueChange={setQueue} />
          </Box>
          <Box className='flex min-w-0 flex-col gap-5'>
            <MyTasks />
            <Box id='sot-malli' className='scroll-mt-20'>
              <StockArrivals />
            </Box>
            <Box id='sot-mungesat' className='scroll-mt-20'>
              <ShortagesPanel />
            </Box>
          </Box>
        </Box>
      </Box>
    </StockActionsProvider>
  );
};

export default LogisticsToday;
