import { Alert, Anchor, Badge, Box, Progress, Text } from '@mantine/core';
import { IconAlertCircle, IconArrowUpRight } from '@tabler/icons-react';
import { format } from 'date-fns';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { usePartners, useSuppliers } from '@/api/queries';
import { DpTable } from '@/components/common';
import { SolarHero } from '@/components/solar3d';
import { PARTNER_TYPE_COLORS, PARTNER_TYPE_LABELS } from '@/config';
import {
  PartnerType,
  type IPartner,
  type ISupplier,
  type TableHeader,
} from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';

const RECENT_LIMIT = 5;

const byNewest = <T extends { createdAt: string }>(a: T, b: T) =>
  b.createdAt.localeCompare(a.createdAt);

const formatDate = (iso: string) => format(new Date(iso), 'dd MMM yyyy');

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

const partnerHeaders: TableHeader<IPartner>[] = [
  {
    key: 'name',
    label: 'Name',
    render: (p) => <span className='font-medium'>{p.name}</span>,
  },
  {
    key: 'type',
    label: 'Type',
    render: (p) => (
      <Badge variant='light' color={PARTNER_TYPE_COLORS[p.type]}>
        {PARTNER_TYPE_LABELS[p.type]}
      </Badge>
    ),
  },
  { key: 'createdAt', label: 'Added', render: (p) => formatDate(p.createdAt) },
];

const supplierHeaders: TableHeader<ISupplier>[] = [
  {
    key: 'name',
    label: 'Name',
    render: (s) => <span className='font-medium'>{s.name}</span>,
  },
  { key: 'country', label: 'Country' },
  { key: 'createdAt', label: 'Added', render: (s) => formatDate(s.createdAt) },
];

type PanelProps = {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

const Panel = ({ title, action, children, className = '' }: PanelProps) => (
  <Box
    className={`min-w-0 rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200/70 ${className}`}
  >
    <Box className='flex items-center justify-between'>
      <Text className='font-semibold text-default'>{title}</Text>
      {action}
    </Box>
    {children}
  </Box>
);

const ViewAll = ({ to }: { to: string }) => (
  <Anchor
    component={Link}
    to={to}
    className='inline-flex items-center gap-1 text-sm font-medium text-brand-hover'
  >
    View all <IconArrowUpRight size={15} />
  </Anchor>
);

/** Labelled horizontal bars; `total` 0 renders empty bars instead of NaN. */
const ShareList = ({
  rows,
  total,
}: {
  rows: { key: string; label: string; count: number; color: string }[];
  total: number;
}) => (
  <Box className='mt-5 flex flex-col gap-4'>
    {rows.map((row) => (
      <Box key={row.key}>
        <Box className='mb-1.5 flex justify-between text-sm'>
          <span className='text-default'>{row.label}</span>
          <span className='font-medium text-secondary'>{row.count}</span>
        </Box>
        <Progress
          value={total ? (row.count / total) * 100 : 0}
          color={row.color}
          size='sm'
          radius='xl'
        />
      </Box>
    ))}
  </Box>
);

const Dashboard = () => {
  const partners = usePartners();
  const suppliers = useSuppliers();

  const partnerList = partners.data ?? [];
  const supplierList = suppliers.data ?? [];
  const loading = partners.isLoading || suppliers.isLoading;
  const show = (value: number) => (loading ? '–' : value);

  const typeRows = Object.values(PartnerType).map((type) => ({
    key: type,
    label: PARTNER_TYPE_LABELS[type],
    count: partnerList.filter((p) => p.type === type).length,
    color: PARTNER_TYPE_COLORS[type],
  }));

  const countryCounts = supplierList.reduce<Record<string, number>>(
    (acc, s) => ({ ...acc, [s.country]: (acc[s.country] ?? 0) + 1 }),
    {},
  );
  const countryRows = Object.entries(countryCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([country, count]) => ({
      key: country,
      label: country,
      count,
      color: 'brand',
    }));

  return (
    <Box className='flex flex-col gap-6'>
      <SolarHero
        title={`${greeting()} ☀️`}
        subtitle='Track the partners you install for and the suppliers you buy panels, inverters and batteries from.'
        stats={[
          { label: 'Partners', value: show(partnerList.length) },
          { label: 'Suppliers', value: show(supplierList.length) },
          {
            label: 'Countries',
            value: show(Object.keys(countryCounts).length),
          },
        ]}
      />

      {(partners.isError || suppliers.isError) && (
        <Alert
          color='red'
          radius='lg'
          icon={<IconAlertCircle size={18} />}
          title='Could not load data from nestjs-api'
        >
          Make sure the backend is running (npm run start:dev in ../nestjs-api)
          and reload.
        </Alert>
      )}

      <Box className='grid grid-cols-1 gap-4 xl:grid-cols-3'>
        <Panel title='Partners by type'>
          <ShareList rows={typeRows} total={partnerList.length} />
        </Panel>
        <Panel
          title='Recent partners'
          action={<ViewAll to={ROUTE_PATHS.PARTNERS} />}
          className='xl:col-span-2'
        >
          <DpTable
            headers={partnerHeaders}
            data={[...partnerList].sort(byNewest).slice(0, RECENT_LIMIT)}
            getRowKey={(p) => p.id}
            loading={partners.isLoading}
            emptyText='No partners yet'
          />
        </Panel>

        <Panel title='Suppliers by country'>
          {countryRows.length ? (
            <ShareList rows={countryRows} total={supplierList.length} />
          ) : (
            <Text className='mt-5 text-sm text-secondary'>
              No suppliers yet
            </Text>
          )}
        </Panel>
        <Panel
          title='Recent suppliers'
          action={<ViewAll to={ROUTE_PATHS.SUPPLIERS} />}
          className='xl:col-span-2'
        >
          <DpTable
            headers={supplierHeaders}
            data={[...supplierList].sort(byNewest).slice(0, RECENT_LIMIT)}
            getRowKey={(s) => s.id}
            loading={suppliers.isLoading}
            emptyText='No suppliers yet'
          />
        </Panel>
      </Box>
    </Box>
  );
};

export default Dashboard;
