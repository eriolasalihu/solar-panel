import { Box } from '@mantine/core';
import {
  IconAlertTriangle,
  IconHandFinger,
  IconPackageExport,
  IconTruckDelivery,
} from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import {
  useShipments,
  useStockProducts,
  useStockRequests,
} from '@/api/queries';
import { DpPageHeader, StatCard } from '@/components/common';
import { MyTasks } from '@/components/dashboard';
import { StockActionsProvider } from '@/components/stock';
import { ShipmentStatus, StockRequestStatus, StockStatus } from '@/interfaces';
import { formatLongDate } from '@/utils';
import RequestQueue, { type Queue } from './RequestQueue';
import ShortagesPanel from './ShortagesPanel';
import StockArrivals from './StockArrivals';

/** A tile's note when it is a problem: red words, the number stays ink. */
const Alert = ({ children }: { children: ReactNode }) => (
  <span className='font-medium text-danger-fg'>{children}</span>
);

const scrollTo = (id: string) =>
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/**
 * Sot for the stock manager (Besi): four numbers (what waits for him,
 * what waits to be picked up, what is short, what is on its way), the
 * request list they pick, and beside it his tasks, the arrivals and the
 * shortages. Nothing about projects or the field.
 */
const LogisticsToday = () => {
  const { data: requests = [] } = useStockRequests();
  const { data: products = [] } = useStockProducts();
  const { data: shipments = [] } = useShipments();
  const [queue, setQueue] = useState<Queue>('pending');
  // A tile opens its tab and brings the list into view (on a phone it
  // is below the tiles).
  const showQueue = (q: Queue) => {
    setQueue(q);
    // 'nearest': no jump when the list is already on screen.
    document
      .getElementById('sot-kerkesat')
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  const pending = requests.filter(
    (r) => r.status === StockRequestStatus.PENDING,
  );
  const toPickUp = requests.filter(
    (r) => r.status === StockRequestStatus.APPROVED,
  ).length;
  // Waiting a week or more: the only thing on the first card worth red.
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const old = pending.filter(
    (r) => new Date(r.createdAt).getTime() <= weekAgo,
  ).length;
  const out = products.filter((p) => p.status === StockStatus.OUT).length;
  const short = products.filter((p) => p.status !== StockStatus.OK).length;
  const coming = shipments.filter(
    (s) => s.status === ShipmentStatus.IN_TRANSIT,
  ).length;

  return (
    <StockActionsProvider>
      <Box className='flex flex-col gap-4'>
        <DpPageHeader
          title='Sot'
          description={`${formatLongDate(new Date()).replace(/^./, (c) => c.toUpperCase())} · detyrat tuaja dhe puna e sotme në stok.`}
        />
        <Box className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
          <StatCard
            layout='tile'
            icon={IconHandFinger}
            label='Për miratim'
            value={pending.length}
            note={
              old > 0 ? (
                <Alert>{old} presin mbi një javë</Alert>
              ) : pending.length > 0 ? (
                'presin përgjigjen tuaj'
              ) : (
                'asnjë nuk pret'
              )
            }
            tone={old > 0 ? 'danger' : 'primary'}
            onClick={() => showQueue('pending')}
          />
          <StatCard
            layout='tile'
            icon={IconPackageExport}
            label='Ende në depo'
            value={toPickUp}
            note='të miratuara, pa u marrë'
            tone='primary'
            onClick={() => showQueue('approved')}
          />
          <StatCard
            layout='tile'
            icon={IconAlertTriangle}
            label='Mungesa'
            value={short}
            note={
              out > 0 ? <Alert>{out} kanë mbaruar fare</Alert> : 'nën minimum'
            }
            tone={out > 0 ? 'danger' : short > 0 ? 'warning' : 'neutral'}
            onClick={() => scrollTo('sot-mungesat')}
          />
          <StatCard
            layout='tile'
            icon={IconTruckDelivery}
            label='Malli që vjen'
            value={coming}
            note='dërgesa në rrugë'
            tone='info'
            onClick={() => scrollTo('sot-malli')}
          />
        </Box>
        <Box className='grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]'>
          <Box id='sot-kerkesat' className='scroll-mt-20'>
            <RequestQueue queue={queue} onQueueChange={setQueue} />
          </Box>
          <Box className='flex min-w-0 flex-col gap-4'>
            <MyTasks />
            <Box id='sot-malli' className='scroll-mt-20'>
              <StockArrivals compact />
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
