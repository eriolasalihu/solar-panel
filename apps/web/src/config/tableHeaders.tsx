import { Box, Text } from '@mantine/core';
import { IconPhone } from '@tabler/icons-react';
import IconTile from '@/components/common/IconTile';
import ItemCell from '@/components/common/ItemCell';
import StatusPill, { TagPill } from '@/components/common/StatusPill';
import ProjectStatusBadge from '@/components/projects/ProjectStatusBadge';
import StageProgress from '@/components/projects/StageProgress';
import ProductImage from '@/components/stock/ProductImage';
import {
  ActivityKindBadge,
  RequestStatusBadge,
  StockStatusBadge,
} from '@/components/stock/StockBadges';
import StockRoleSelect from '@/components/stock/StockRoleSelect';
import {
  ActivityKind,
  StockRequestStatus,
  type IInvoice,
  type IPartner,
  type IProjectListItem,
  type ILead,
  ShipmentStatus,
  type IShipment,
  type IStockMovement,
  type IStockProduct,
  type IStockRequest,
  type IStockUser,
  type ISupplier,
  type TableHeader,
} from '@/interfaces';
import {
  formatDate,
  formatDayLabel,
  formatEur,
  formatKw,
  formatMinimum,
  formatQuantity,
  projectSubtitle,
} from '@/utils';
import { INVOICE_STATUS_LOOKS } from './finance';
import { LEAD_SOURCE_LABELS, LEAD_STATUS_BY_STATUS } from './leads';
import { PARTNER_TYPE_ICONS, PARTNER_TYPE_LABELS } from './partners';
import { PRODUCT_CATEGORY_LABELS } from './products';
import { SHIPMENT_STATUS_LOOKS, STOCK_TERMS } from './stock';

// Column definitions for the list pages' DpTables. They render components,
// so import them from '@/config/tableHeaders' rather than the '@/config'
// barrel, which components themselves import (that would be a cycle).

/** "Të gjitha projektet" on a wide screen (phones get cards). */
export const projectHeaders: TableHeader<IProjectListItem>[] = [
  {
    key: 'title',
    label: 'Projekti',
    render: (p) => (
      <Box className='min-w-0'>
        <Text className='text-base font-semibold text-default'>{p.title}</Text>
        <Text className='text-sm text-secondary'>{projectSubtitle(p)}</Text>
      </Box>
    ),
  },
  {
    key: 'stage',
    label: 'Faza',
    className: 'w-56',
    render: (p) => <StageProgress project={p} />,
  },
  {
    key: 'nextStep',
    label: 'Hapi i radhës',
    render: (p) => p.nextStep ?? '–',
  },
  {
    key: 'stageDueAt',
    label: 'Afati',
    className: 'whitespace-nowrap tabular-nums',
    render: (p) => (p.stageDueAt ? formatDate(p.stageDueAt, 'dd.MM') : '–'),
  },
  {
    key: 'status',
    label: 'Statusi',
    render: (p) => <ProjectStatusBadge status={p.status} />,
  },
];

export const leadHeaders: TableHeader<ILead>[] = [
  {
    key: 'fullName',
    label: 'Klienti',
    render: (lead) => (
      <Box className='min-w-0'>
        <Text className='truncate text-sm font-semibold text-default'>
          {lead.fullName}
        </Text>
        <Text className='truncate text-xs text-secondary'>
          {lead.company ?? PARTNER_TYPE_LABELS[lead.partnerType]}
        </Text>
      </Box>
    ),
  },
  {
    key: 'status',
    label: 'Statusi',
    render: (lead) => (
      <StatusPill look={LEAD_STATUS_BY_STATUS[lead.status]} size='sm' />
    ),
  },
  {
    key: 'source',
    label: 'Burimi',
    render: (lead) => LEAD_SOURCE_LABELS[lead.source],
  },
  {
    key: 'estimatedKw',
    label: 'Madhësia',
    render: (lead) =>
      lead.estimatedKw == null ? '-' : formatKw(lead.estimatedKw),
  },
  {
    key: 'phone',
    label: 'Kontakti',
    render: (lead) =>
      lead.phone || lead.email ? (
        <Box className='min-w-0'>
          {lead.phone && (
            <Text className='flex items-center gap-1 text-sm'>
              <IconPhone size={13} className='shrink-0 text-tertiary' />
              {lead.phone}
            </Text>
          )}
          {lead.email && (
            <Text className='truncate text-xs text-secondary'>
              {lead.email}
            </Text>
          )}
        </Box>
      ) : (
        '-'
      ),
  },
  { key: 'city', label: 'Qyteti' },
  {
    key: 'createdAt',
    label: 'Shtuar',
    render: (lead) => formatDate(lead.createdAt, 'dd MMM'),
  },
];

export const partnerHeaders: TableHeader<IPartner>[] = [
  {
    key: 'name',
    label: 'Emri',
    render: (partner) => <span className='font-semibold'>{partner.name}</span>,
  },
  {
    key: 'type',
    label: 'Lloji',
    render: (partner) => (
      <TagPill
        label={PARTNER_TYPE_LABELS[partner.type]}
        icon={PARTNER_TYPE_ICONS[partner.type]}
      />
    ),
  },
  { key: 'contactName', label: 'Kontakti' },
  { key: 'email', label: 'Email-i' },
  { key: 'phone', label: 'Telefoni' },
  { key: 'city', label: 'Qyteti' },
];

export const supplierHeaders: TableHeader<ISupplier>[] = [
  {
    key: 'name',
    label: 'Emri',
    render: (supplier) => (
      <span className='font-semibold'>{supplier.name}</span>
    ),
  },
  { key: 'country', label: 'Shteti' },
  { key: 'contactName', label: 'Kontakti' },
  { key: 'email', label: 'Email-i' },
  { key: 'phone', label: 'Telefoni' },
];

export const invoiceHeaders: TableHeader<IInvoice>[] = [
  {
    key: 'number',
    label: 'Fatura',
    render: (inv) => (
      <Box className='min-w-0'>
        <Text className='font-mono text-sm font-semibold text-default'>
          {inv.number}
        </Text>
        <Text className='text-xs text-secondary'>
          {formatDate(inv.issuedAt, 'd MMM yyyy')}
        </Text>
      </Box>
    ),
  },
  {
    key: 'project',
    label: 'Projekti',
    render: (inv) => (
      <Box className='min-w-0'>
        <Text className='truncate text-sm font-semibold'>
          {inv.project.title}
        </Text>
        <Text className='truncate text-xs text-secondary'>
          {inv.project.partner.name}
        </Text>
      </Box>
    ),
  },
  {
    key: 'amountEur',
    label: 'Shuma',
    render: (inv) => formatEur(inv.amountEur),
  },
  {
    key: 'balanceEur',
    label: 'Mbetet',
    render: (inv) =>
      inv.cancelledAt ? (
        '–'
      ) : (
        <span className={inv.balanceEur > 0 ? 'font-semibold' : undefined}>
          {formatEur(inv.balanceEur)}
        </span>
      ),
  },
  {
    key: 'dueDate',
    label: 'Afati',
    render: (inv) => (
      <span className={inv.daysOverdue > 0 ? 'text-danger-fg' : undefined}>
        {formatDate(inv.dueDate, 'd MMM yyyy')}
      </span>
    ),
  },
  {
    key: 'status',
    label: 'Statusi',
    render: (inv) => (
      <StatusPill look={INVOICE_STATUS_LOOKS[inv.status]} size='sm' />
    ),
  },
];

/** The answer to a request in words: who, when, and the reason if no. */
const requestDecision = (r: IStockRequest) => {
  const when = (iso: string | null) =>
    iso ? formatDayLabel(iso, { time: true }) : '';
  switch (r.status) {
    case StockRequestStatus.PENDING:
      return <span className='text-secondary'>Ende pa përgjigje</span>;
    case StockRequestStatus.ISSUED:
      return `U mor ${when(r.issuedAt)}${r.issuedBy ? ` (shënoi ${r.issuedBy.fullName})` : ''}`;
    case StockRequestStatus.CANCELLED:
      return `U anulua ${when(r.cancelledAt)}`;
    default:
      return (
        <Box className='min-w-0'>
          <Text className='text-sm'>
            Vendosi {r.decidedBy?.fullName ?? '–'}, {when(r.decidedAt)}
          </Text>
          {r.rejectReason && (
            <Text className='text-sm text-danger-fg'>
              Arsyeja: {r.rejectReason}
            </Text>
          )}
        </Box>
      );
  }
};

/** Photo, name and code: the first column of every stock table. */
const productCell = (
  p: { name: string; sku: string; imageUrl: string | null },
  extra?: string,
  category?: IStockProduct['category'],
) => (
  <ItemCell
    media={
      <ProductImage
        imageUrl={p.imageUrl}
        name={p.name}
        category={category}
        size='md'
      />
    }
    title={p.name}
    subtitle={
      <>
        Kodi <span className='font-mono'>{p.sku}</span>
        {extra && ` · ${extra}`}
      </>
    }
  />
);

export const stockProductHeaders: TableHeader<IStockProduct>[] = [
  {
    key: 'name',
    label: 'Produkti',
    render: (p) =>
      productCell(p, PRODUCT_CATEGORY_LABELS[p.category], p.category),
  },
  {
    key: 'free',
    label: STOCK_TERMS.free,
    className: 'tabular-nums whitespace-nowrap',
    render: (p) => (
      <>
        <span className='font-semibold'>{formatQuantity(p.free, p.unit)}</span>
        {p.damaged > 0 && (
          <span className='block text-xs font-semibold text-warning-fg'>
            {STOCK_TERMS.damaged}: {formatQuantity(p.damaged, p.unit)}
          </span>
        )}
      </>
    ),
  },
  {
    key: 'status',
    label: 'Gjendja',
    render: (p) => <StockStatusBadge status={p.status} />,
  },
  {
    key: 'inStock',
    label: STOCK_TERMS.inStock,
    className: 'tabular-nums whitespace-nowrap',
    render: (p) => formatQuantity(p.inStock, p.unit),
  },
  {
    key: 'reserved',
    label: STOCK_TERMS.reserved,
    className: 'tabular-nums whitespace-nowrap',
    render: (p) => formatQuantity(p.reserved, p.unit),
  },
  {
    key: 'minQuantity',
    label: STOCK_TERMS.minQuantity,
    className: 'tabular-nums whitespace-nowrap',
    render: (p) => formatMinimum(p.minQuantity, p.unit),
  },
];

export const stockRequestHeaders: TableHeader<IStockRequest>[] = [
  {
    key: 'product',
    label: 'Produkti',
    render: (r) => productCell(r.product),
  },
  {
    key: 'quantity',
    label: 'Sa kërkoi',
    className: 'tabular-nums font-semibold whitespace-nowrap',
    render: (r) => formatQuantity(r.quantity, r.product.unit),
  },
  {
    key: 'requestedBy',
    label: 'Kush e kërkoi',
    render: (r) => (
      <Box className='min-w-0'>
        <Text className='text-sm'>{r.requestedBy.fullName}</Text>
        <Text className='text-sm text-secondary'>
          {formatDayLabel(r.createdAt, { time: true })}
        </Text>
      </Box>
    ),
  },
  {
    key: 'project',
    label: 'Për projektin',
    render: (r) => r.project?.title ?? 'Pa projekt',
  },
  {
    key: 'status',
    label: 'Gjendja',
    render: (r) => <RequestStatusBadge status={r.status} />,
  },
  { key: 'decision', label: 'Përgjigjja', render: requestDecision },
];

/** Arrived or cancelled shipments: the history under "Malli që po vjen". */
export const shipmentHistoryHeaders: TableHeader<IShipment>[] = [
  {
    key: 'name',
    label: 'Ngarkesa',
    render: (s) => {
      const from = [s.origin, s.supplier?.name].filter(Boolean).join(' · ');
      const look = SHIPMENT_STATUS_LOOKS[s.status];
      return (
        <ItemCell
          media={<IconTile icon={look.icon} tone={look.tone} />}
          title={s.name}
          subtitle={from || undefined}
        />
      );
    },
  },
  {
    key: 'status',
    label: 'Gjendja',
    render: (s) => <StatusPill look={SHIPMENT_STATUS_LOOKS[s.status]} />,
  },
  {
    key: 'date',
    label: 'Data',
    className: 'whitespace-nowrap',
    render: (s) =>
      s.status === ShipmentStatus.RECEIVED && s.receivedAt
        ? formatDayLabel(s.receivedAt)
        : `pritej ${formatDayLabel(s.expectedAt)}`,
  },
  {
    key: 'lines',
    label: 'Çka solli',
    render: (s) => {
      const [first, ...rest] = s.lines;
      if (!first) return '—';
      return (
        <Text className='text-sm text-default'>
          <span className='font-semibold tabular-nums'>
            {formatQuantity(first.quantity, first.product.unit)}
          </span>{' '}
          {first.product.name}
          {rest.length > 0 && (
            <span className='text-secondary'> +{rest.length} të tjera</span>
          )}
        </Text>
      );
    },
  },
  {
    key: 'notes',
    label: 'Shënim',
    render: (s) => (
      <Text className='line-clamp-1 max-w-xs text-xs text-secondary'>
        {s.notes ?? '—'}
      </Text>
    ),
  },
];

export const stockMovementHeaders: TableHeader<IStockMovement>[] = [
  {
    key: 'product',
    label: 'Produkti',
    render: (m) => productCell(m.product),
  },
  {
    key: 'occurredAt',
    label: 'Kur',
    className: 'whitespace-nowrap',
    render: (m) => formatDayLabel(m.occurredAt),
  },
  {
    key: 'type',
    label: 'Çka ndodhi',
    render: (m) => <ActivityKindBadge kind={ActivityKind[m.type]} />,
  },
  {
    key: 'quantity',
    label: 'Sa',
    className: 'tabular-nums whitespace-nowrap',
    render: (m) => (
      <span className='font-semibold'>
        {formatQuantity(m.quantity, m.product.unit, { signed: true })}
      </span>
    ),
  },
  {
    key: 'balanceAfter',
    label: 'Mbetën në depo',
    className: 'tabular-nums whitespace-nowrap',
    render: (m) => formatQuantity(m.balanceAfter, m.product.unit),
  },
  {
    key: 'context',
    label: 'Për projektin / nga dërgesa',
    render: (m) => m.project?.title ?? m.shipment?.name ?? '–',
  },
  { key: 'user', label: 'Kush', render: (m) => m.user?.fullName ?? '–' },
  { key: 'note', label: 'Shënim', render: (m) => m.note ?? '–' },
];

export const stockUserHeaders: TableHeader<IStockUser>[] = [
  {
    key: 'fullName',
    label: 'Emri',
    render: (u) => <span className='font-semibold'>{u.fullName}</span>,
  },
  { key: 'email', label: 'Email-i' },
  {
    key: 'stockRole',
    label: 'Çka mund të bëjë',
    render: (u) => <StockRoleSelect user={u} />,
  },
];
