import { Box, Text, UnstyledButton } from '@mantine/core';
import { useState } from 'react';
import { PersonAvatar, StatusPill } from '@/components/common';
import { STOCK_REQUEST_STATUS_LOOKS } from '@/config';
import { requestDecision } from '@/config/tableHeaders';
import { StockRequestStatus, type IStockRequest } from '@/interfaces';
import { formatDayLabel, formatQuantity } from '@/utils';
import { RequestActions } from '@/components/stock';

/** Closed requests shown before "Shfaq të gjitha". */
const CLOSED_PREVIEW = 5;

const GROUPS: {
  key: string;
  title: string;
  statuses: StockRequestStatus[];
  /** Closed ones keep their status pill (they differ); open ones share it. */
  showStatus: boolean;
}[] = [
  {
    key: 'pending',
    title: 'Presin përgjigje',
    statuses: [StockRequestStatus.PENDING],
    showStatus: false,
  },
  {
    key: 'approved',
    title: 'Të miratuara · presin të merren',
    statuses: [StockRequestStatus.APPROVED],
    showStatus: false,
  },
  {
    key: 'closed',
    title: 'Të mbyllura',
    statuses: [
      StockRequestStatus.ISSUED,
      StockRequestStatus.REJECTED,
      StockRequestStatus.CANCELLED,
    ],
    showStatus: true,
  },
];

/**
 * One product's requests, not as a table: grouped by what they need
 * (waiting for Besi, approved and not yet taken, closed), each request a
 * row — who (avatar), how much, for which project and when, what was
 * decided — with small buttons on the right. Closed ones show the last
 * five until "Shfaq të gjitha".
 */
const ProductRequestsList = ({ requests }: { requests: IStockRequest[] }) => {
  const [allClosed, setAllClosed] = useState(false);
  return (
    <Box className='flex flex-col gap-5'>
      {GROUPS.map((group) => {
        const rows = requests.filter((r) => group.statuses.includes(r.status));
        if (rows.length === 0) return null;
        const closed = group.key === 'closed';
        const shown =
          closed && !allClosed ? rows.slice(0, CLOSED_PREVIEW) : rows;
        return (
          <Box key={group.key} component='section'>
            <Box className='mb-2 flex items-center gap-2'>
              <Text
                component='h3'
                className='text-[11px] font-semibold uppercase tracking-wider text-tertiary'
              >
                {group.title}
              </Text>
              <span className='rounded-full bg-surface-muted px-1.5 text-[11px] font-semibold tabular-nums text-secondary'>
                {rows.length}
              </span>
            </Box>
            <Box
              component='ul'
              className='divide-y divide-line overflow-hidden rounded-xl bg-surface ring-1 ring-line'
            >
              {shown.map((r) => (
                <RequestRow key={r.id} r={r} showStatus={group.showStatus} />
              ))}
            </Box>
            {closed && rows.length > CLOSED_PREVIEW && (
              <UnstyledButton
                onClick={() => setAllClosed((v) => !v)}
                className='mt-2 text-sm font-medium text-primary-fg hover:underline'
              >
                {allClosed
                  ? 'Shfaq më pak'
                  : `Shfaq të gjitha (${rows.length})`}
              </UnstyledButton>
            )}
          </Box>
        );
      })}
    </Box>
  );
};

const RequestRow = ({
  r,
  showStatus,
}: {
  r: IStockRequest;
  showStatus: boolean;
}) => (
  <Box
    component='li'
    className='flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center'
  >
    <Box className='flex min-w-0 flex-1 items-start gap-3'>
      <PersonAvatar person={r.requestedBy} size={36} />
      <Box className='min-w-0 flex-1'>
        <Text className='text-sm text-default'>
          <strong className='font-semibold'>{r.requestedBy.fullName}</strong>{' '}
          kërkoi{' '}
          <strong className='font-semibold tabular-nums'>
            {formatQuantity(r.quantity, r.product.unit)}
          </strong>
        </Text>
        <Text className='truncate text-xs text-secondary'>
          {r.project?.title ?? 'Pa projekt'} ·{' '}
          {formatDayLabel(r.createdAt, { time: true })}
        </Text>
        {r.status !== StockRequestStatus.PENDING && (
          <Box className='mt-1 text-xs text-tertiary [&_p]:text-xs'>
            {requestDecision(r)}
          </Box>
        )}
        {r.note && (
          <Text className='mt-1 text-xs italic text-secondary'>«{r.note}»</Text>
        )}
      </Box>
    </Box>
    <Box className='flex shrink-0 items-center gap-2'>
      {showStatus && (
        <StatusPill look={STOCK_REQUEST_STATUS_LOOKS[r.status]} size='sm' />
      )}
      <RequestActions request={r} size='sm' inline />
    </Box>
  </Box>
);

export default ProductRequestsList;
