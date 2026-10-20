import { Box, Button, Tooltip } from '@mantine/core';
import { IconCheck, IconPackageExport, IconX } from '@tabler/icons-react';
import { useDecideStockRequest, useStockProducts } from '@/api/queries';
import { TagPill } from '@/components/common';
import { STOCK_ACTIONS } from '@/config';
import { useStockActions, useStockPermissions } from '@/hooks';
import { StockRequestStatus, type IStockRequest } from '@/interfaces';
import { formatQuantity, requestWhat } from '@/utils';

type RequestActionsProps = {
  request: IStockRequest;
  /** 'lg' on the overview's to-do list, 'md' in tables. */
  size?: 'sm' | 'md' | 'lg';
  /** Side by side on phones too, sharing the row (lists, not tables). */
  inline?: boolean;
};

/**
 * What the current user may do with a request in its current state:
 * approve / reject a pending one, mark an approved one as taken, cancel.
 * Every button says what it does in words.
 */
const RequestActions = ({
  request,
  size = 'md',
  inline = false,
}: RequestActionsProps) => {
  const { canManage, canCancel } = useStockPermissions();
  const open = useStockActions();
  const decide = useDecideStockRequest();
  // How many are free now, so a manager sees before approving whether the
  // warehouse has enough (the API refuses it anyway when it doesn't).
  const { data: products } = useStockProducts();
  const free = products?.find((p) => p.id === request.product.id)?.free;

  const busy = (action: 'approve' | 'issue') =>
    decide.isPending &&
    decide.variables.id === request.id &&
    decide.variables.action === action;
  const what = requestWhat(request);
  const icon = size === 'lg' ? 22 : size === 'sm' ? 16 : 18;

  const pending = request.status === StockRequestStatus.PENDING;
  const enough = free === undefined || free >= request.quantity;
  const approved = request.status === StockRequestStatus.APPROVED;
  // A manager answers a pending request with "Jo, refuzo" instead.
  const cancellable = canCancel(request) && !(canManage && pending);
  if (!(canManage && (pending || approved)) && !cancellable) return null;

  return (
    <Box
      className={
        inline
          ? 'flex gap-2 max-sm:w-full sm:justify-end [&>*]:max-sm:flex-1'
          : 'flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end'
      }
    >
      {canManage && pending && (
        <>
          {free !== undefined && (
            <Box className='self-center'>
              <TagPill
                label={
                  enough
                    ? `Në depo ${formatQuantity(free, request.product.unit)}`
                    : `Mungon · në depo ${formatQuantity(free, request.product.unit)}`
                }
                tone={enough ? 'success' : 'danger'}
              />
            </Box>
          )}
          <Tooltip
            label='Nuk ka mjaftueshëm në depo për ta miratuar'
            disabled={enough}
          >
            {/* A disabled button fires no hover: the span shows the tip. */}
            <span className='inline-flex'>
              <Button
                size={size}
                color='success'
                disabled={!enough}
                leftSection={<IconCheck size={icon} aria-hidden />}
                loading={busy('approve')}
                aria-label={`${STOCK_ACTIONS.approve}: ${what} për ${request.requestedBy.fullName}`}
                // Asks first (ApproveRequestModal): a tap alone never approves.
                onClick={() => open({ kind: 'approve', request })}
              >
                {STOCK_ACTIONS.approve}
              </Button>
            </span>
          </Tooltip>
          <Button
            size={size}
            color='danger'
            variant='light'
            leftSection={<IconX size={icon} aria-hidden />}
            aria-label={`${STOCK_ACTIONS.reject}: ${what} për ${request.requestedBy.fullName}`}
            onClick={() => open({ kind: 'reject', request })}
          >
            {STOCK_ACTIONS.reject}
          </Button>
        </>
      )}
      {canManage && approved && (
        <Button
          size={size}
          variant='light'
          leftSection={<IconPackageExport size={icon} aria-hidden />}
          loading={busy('issue')}
          aria-label={`${STOCK_ACTIONS.issue}: ${what}`}
          // Asks first: the stock goes down.
          onClick={() => open({ kind: 'issue', request })}
        >
          {STOCK_ACTIONS.issue}
        </Button>
      )}
      {cancellable && (
        <Button
          size={size === 'lg' ? 'md' : size}
          variant='default'
          aria-label={`${STOCK_ACTIONS.cancelRequest}: ${what}`}
          onClick={() => open({ kind: 'cancelRequest', request })}
        >
          {STOCK_ACTIONS.cancelRequest}
        </Button>
      )}
    </Box>
  );
};

export default RequestActions;
