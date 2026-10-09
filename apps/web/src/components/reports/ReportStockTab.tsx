import { Box, Text } from '@mantine/core';
import {
  IconAlertOctagon,
  IconCircleCheck,
  IconClock,
  IconHandFinger,
  IconPackage,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import {
  DpTable,
  IconTile,
  ItemCell,
  Panel,
  StatCard,
  StatusPill,
} from '@/components/common';
import { REPORT_TONE, reportLook } from '@/config';
import type { ICompanyReport, TableHeader } from '@/interfaces';
import { stockProductPath, stockTabPath } from '@/routes/paths';
import { formatDayLabel, pluralize } from '@/utils';
import ReportList, { ReportListItem } from './ReportList';

type Attention = ICompanyReport['stock']['attention'][number];

const HEADERS: TableHeader<Attention>[] = [
  {
    key: 'name',
    label: 'Produkti',
    render: (p) => (
      <ItemCell
        media={
          <IconTile icon={IconPackage} tone={REPORT_TONE[p.status.tone]} />
        }
        title={p.name}
      />
    ),
  },
  { key: 'free', label: 'Të lira', className: 'whitespace-nowrap' },
  { key: 'minimum', label: 'Minimumi', className: 'whitespace-nowrap' },
  {
    key: 'status',
    label: 'Gjendja',
    render: (p) => (
      <StatusPill look={reportLook(p.status.label, p.status.tone)} size='sm' />
    ),
  },
  { key: 'todo', label: 'Çka duhet bërë' },
];

/** "Stoku": products to order, material requests, what's coming, damaged goods. */
const ReportStockTab = ({ report }: { report: ICompanyReport }) => {
  const { stock } = report;
  const navigate = useNavigate();

  return (
    <Box className='flex flex-col gap-4'>
      <Box className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          layout='tile'
          icon={IconHandFinger}
          label='Kërkesa për material'
          value={stock.requests.total}
          tone='primary'
          to={stockTabPath('requests')}
        />
        <StatCard
          layout='tile'
          icon={IconCircleCheck}
          label='Të aprovuara'
          value={stock.requests.approved}
          tone='success'
          to={stockTabPath('requests')}
        />
        <StatCard
          layout='tile'
          icon={IconClock}
          label='Presin përgjigje'
          value={stock.requests.pending}
          tone={stock.requests.pending > 0 ? 'warning' : 'neutral'}
          highlight={stock.requests.pending > 0}
          to={stockTabPath('requests')}
        />
        <StatCard
          layout='tile'
          icon={IconAlertOctagon}
          label='Mall i dëmtuar pa vendim'
          value={stock.damagedWaiting}
          note='Hap «Malli i dëmtuar»'
          tone={stock.damagedWaiting > 0 ? 'warning' : 'neutral'}
          highlight={stock.damagedWaiting > 0}
          to={stockTabPath('damaged')}
        />
      </Box>

      <Panel
        title='Produkte që duan vëmendje'
        description={`Kanë mbaruar ose kanë rënë nën minimum. Gjithsej ${pluralize(stock.products, 'produkt', 'produkte')} në ${pluralize(stock.warehouses, 'depo', 'depo')}.`}
        compact
        className='min-w-0'
      >
        <DpTable
          headers={HEADERS}
          data={stock.attention}
          getRowKey={(p) => p.productId}
          emptyText='Asnjë produkt nën minimum. Depoja është në rregull.'
          minWidth={720}
          onRowClick={(p) => void navigate(stockProductPath(p.productId))}
          rowLabel={(p) => `Hap ${p.name}`}
          mobileRow={(p) => (
            <Box className='flex items-center justify-between gap-3'>
              <Box className='min-w-0'>
                <Text className='truncate text-sm font-semibold text-default'>
                  {p.name}
                </Text>
                <Text className='truncate text-xs text-secondary'>
                  {p.free} · min. {p.minimum}
                </Text>
              </Box>
              <StatusPill
                look={reportLook(p.status.label, p.status.tone)}
                size='sm'
              />
            </Box>
          )}
        />
      </Panel>

      <Panel title='Malli që po vjen' compact>
        <ReportList
          empty={stock.incoming.length ? null : 'Asgjë nuk është rrugës tani.'}
        >
          {stock.incoming.map((s, i) => (
            <ReportListItem
              key={`${s.name}-${i}`}
              title={s.name}
              meta={s.lines}
              to={stockTabPath('shipments')}
              trailing={
                <Text className='text-sm text-secondary'>
                  pritet {formatDayLabel(s.expectedAt)}
                </Text>
              }
            />
          ))}
        </ReportList>
      </Panel>
    </Box>
  );
};

export default ReportStockTab;
