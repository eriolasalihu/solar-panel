import {
  ActionIcon,
  Box,
  Button,
  Checkbox,
  Text,
  Tooltip,
} from '@mantine/core';
import { IconCheck, IconPackageExport, IconX } from '@tabler/icons-react';
import { TagPill } from '@/components/common';
import { ProductImage } from '@/components/stock';
import { useStockActions } from '@/hooks';
import type {
  IStockProduct,
  IStockRequest,
  StockRequestQueue,
} from '@/interfaces';
import { formatQuantity, projectPlace } from '@/utils';
import { RequestAge } from '@/components/logistics';

/**
 * One request as a row: a checkbox (for doing several at once), the
 * product's photo, how many of what, who asked and for which project, how
 * long it has waited; the stock only when it is not enough; then ✓ / ✗,
 * or "U mor" once approved.
 */
const RequestRow = ({
  request,
  product,
  queue,
  enough,
  total,
  checked,
  selectable,
  onCheck,
}: {
  request: IStockRequest;
  product?: IStockProduct;
  queue: StockRequestQueue;
  enough: boolean;
  /** All open requests for this product, when there are several. */
  total: { quantity: number; count: number } | null;
  checked: boolean;
  selectable: boolean;
  onCheck: (checked: boolean) => void;
}) => {
  const open = useStockActions();
  const free = product?.free ?? null;
  const what = `${formatQuantity(request.quantity, request.product.unit)} ${request.product.name}`;
  const since =
    queue === 'approved' && request.decidedAt
      ? request.decidedAt
      : request.createdAt;

  return (
    <Box
      component='li'
      className={`flex flex-col gap-3 py-3 sm:flex-row sm:items-center ${checked ? 'bg-primary-soft/40' : ''}`}
    >
      <Box className='flex min-w-0 flex-1 items-center gap-3'>
        {/* No checkbox when the stock can't cover it at all (a blank
            space keeps the rows lined up). */}
        {queue === 'pending' && !enough ? (
          <Box className='w-5 shrink-0' aria-hidden />
        ) : (
          <Checkbox
            size='sm'
            checked={checked}
            disabled={!selectable}
            onChange={(e) => onCheck(e.currentTarget.checked)}
            aria-label={`Zgjidh: ${what}`}
          />
        )}
        <ProductImage
          imageUrl={request.product.imageUrl}
          name={request.product.name}
          category={product?.category}
          size='md'
        />
        <Box className='min-w-0'>
          <Text className='truncate text-sm text-default'>
            <span className='font-semibold tabular-nums'>
              {formatQuantity(request.quantity, request.product.unit)}
            </span>{' '}
            {request.product.name}
          </Text>
          <Text className='truncate text-xs text-secondary'>
            {[
              request.requestedBy.fullName,
              request.project && projectPlace(request.project),
            ]
              .filter(Boolean)
              .join(' · ')}
            {total && (
              <span
                className={
                  free !== null && total.quantity > free
                    ? 'font-medium text-warning-fg'
                    : undefined
                }
              >
                {` · gjithsej ${formatQuantity(total.quantity, request.product.unit)} në ${total.count} kërkesa`}
                {free !== null &&
                  total.quantity > free &&
                  ` (në depo ${formatQuantity(free, request.product.unit)})`}
              </span>
            )}
          </Text>
          {request.note && (
            <Text className='truncate text-xs italic text-tertiary'>
              “{request.note}”
            </Text>
          )}
        </Box>
      </Box>

      <Box className='flex items-center gap-2 max-sm:justify-between sm:shrink-0'>
        <Box className='flex items-center gap-2'>
          {queue === 'pending' && !enough && free !== null && (
            <TagPill
              label={`Mungon · në depo ${formatQuantity(free, request.product.unit)}`}
              tone='danger'
            />
          )}
          <RequestAge since={since} />
        </Box>
        {queue === 'pending' ? (
          <Box className='flex gap-1.5'>
            <Tooltip
              label={
                enough ? 'Mirato' : 'Nuk ka mjaftueshëm në depo për ta miratuar'
              }
            >
              <ActionIcon
                size={34}
                radius='xl'
                color='success'
                variant='light'
                disabled={!enough}
                aria-label={`Mirato: ${what} për ${request.requestedBy.fullName}`}
                // Asks first (ApproveRequestModal): a tap alone never approves.
                onClick={() => open({ kind: 'approve', request })}
              >
                <IconCheck size={18} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label='Refuzo (me arsye)'>
              <ActionIcon
                size={34}
                radius='xl'
                color='gray'
                variant='subtle'
                aria-label={`Refuzo: ${what} për ${request.requestedBy.fullName}`}
                onClick={() => open({ kind: 'reject', request })}
              >
                <IconX size={18} />
              </ActionIcon>
            </Tooltip>
          </Box>
        ) : (
          <Button
            size='xs'
            radius='xl'
            variant='light'
            leftSection={<IconPackageExport size={14} aria-hidden />}
            // Asks first: the stock goes down.
            onClick={() => open({ kind: 'issue', request })}
          >
            U mor
          </Button>
        )}
      </Box>
    </Box>
  );
};

export default RequestRow;
