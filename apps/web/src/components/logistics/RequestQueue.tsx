import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Checkbox,
  Tabs,
  Text,
  Tooltip,
} from '@mantine/core';
import {
  IconCheck,
  IconCircleCheck,
  IconInfoCircle,
  IconPackageExport,
  IconX,
} from '@tabler/icons-react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useState } from 'react';
import { useStockProducts, useStockRequests } from '@/api/queries';
import { Callout, Card, LoadState, TagPill } from '@/components/common';
import { ProductImage } from '@/components/stock';
import { STOCK_LOAD_ERRORS } from '@/config';
import { useStockActions } from '@/hooks';
import {
  StockRequestStatus,
  type IStockProduct,
  type IStockRequest,
} from '@/interfaces';
import { formatQuantity, projectPlace } from '@/utils';
import BulkDecideModal from './BulkDecideModal';

export type Queue = 'pending' | 'approved';

const QUEUE_TEXT: Record<
  Queue,
  { title: string; help: string; empty: string; bulk: string }
> = {
  pending: {
    title: 'Për miratim',
    help: 'Kërkesa të reja për material. ✓ e zë materialin për projektin, ✗ e refuzon me arsye. Më të vjetrat dalin të parat.',
    empty: 'Asnjë kërkesë nuk pret përgjigjen tuaj.',
    bulk: 'Mirato të zgjedhurat',
  },
  approved: {
    title: 'Ende në depo',
    help: 'Të miratuara, por materiali është ende në depo. Kur personi e merr, shtypni «U mor»: stoku zbritet.',
    empty: 'Asgjë e miratuar nuk është duke pritur në depo.',
    bulk: 'Shëno si të marra',
  },
};

/**
 * How long a request has waited, as quiet text in its own column: grey,
 * amber from 5 days, red (and bold) from 10 — so red stays rare.
 */
const Age = ({ since }: { since: string }) => {
  const days = differenceInCalendarDays(new Date(), parseISO(since));
  return (
    <Text
      className={`w-14 shrink-0 text-right text-xs tabular-nums ${
        days >= 10
          ? 'font-semibold text-danger-fg'
          : days >= 5
            ? 'font-medium text-warning-fg'
            : 'text-tertiary'
      }`}
    >
      {days <= 0 ? 'sot' : days === 1 ? '1 ditë' : `${days} ditë`}
    </Text>
  );
};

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
  queue: Queue;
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
          <Age since={since} />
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

/**
 * The stock manager's request queue, one list at a time, picked with the
 * tabs on top (with their counts): what waits for his answer, or what he
 * approved and is still in the warehouse. Oldest first, with how long each one waited;
 * several can be ticked and done with one confirmation.
 */
const RequestQueue = ({
  queue,
  onQueueChange,
}: {
  queue: Queue;
  onQueueChange: (queue: Queue) => void;
}) => {
  const { data: requests = [], isLoading, isError } = useStockRequests();
  const { data: products = [] } = useStockProducts();
  const [picked, setPicked] = useState<{ queue: Queue; ids: number[] }>({
    queue,
    ids: [],
  });
  const [confirming, setConfirming] = useState(false);
  const productById = new Map(products.map((p) => [p.id, p]));
  const status =
    queue === 'pending'
      ? StockRequestStatus.PENDING
      : StockRequestStatus.APPROVED;
  const counts: Record<Queue, number> = {
    pending: requests.filter((r) => r.status === StockRequestStatus.PENDING)
      .length,
    approved: requests.filter((r) => r.status === StockRequestStatus.APPROVED)
      .length,
  };
  const shown = requests
    .filter((r) => r.status === status)
    .sort((a, b) =>
      queue === 'pending'
        ? a.createdAt.localeCompare(b.createdAt)
        : (a.decidedAt ?? '').localeCompare(b.decidedAt ?? ''),
    );
  // Picks belong to one list; switching lists (or a pick that is gone
  // after a save) drops them.
  const ids = (picked.queue === queue ? picked.ids : []).filter((id) =>
    shown.some((r) => r.id === id),
  );
  const selected = shown.filter((r) => ids.includes(r.id));
  const setIds = (next: number[]) => setPicked({ queue, ids: next });

  // Approving takes from what is free: a row can be picked only while
  // the free stock covers it plus the picks for the same product.
  const pickedOf = (productId: number, exceptId: number) =>
    selected
      .filter((r) => r.product.id === productId && r.id !== exceptId)
      .reduce((n, r) => n + r.quantity, 0);
  const enoughAlone = (r: IStockRequest) => {
    const free = productById.get(r.product.id)?.free;
    return free === undefined || free >= r.quantity;
  };
  const selectable = (r: IStockRequest) => {
    if (queue === 'approved') return true;
    const free = productById.get(r.product.id)?.free;
    return (
      free === undefined || free >= r.quantity + pickedOf(r.product.id, r.id)
    );
  };
  // "All": the ones that fit, in order (oldest get the stock first).
  const selectAll = () => {
    const next: number[] = [];
    const used = new Map<number, number>();
    for (const r of shown) {
      const free = productById.get(r.product.id)?.free;
      const taken = used.get(r.product.id) ?? 0;
      if (
        queue === 'pending' &&
        free !== undefined &&
        taken + r.quantity > free
      ) {
        continue;
      }
      used.set(r.product.id, taken + r.quantity);
      next.push(r.id);
    }
    setIds(next);
  };
  const allPicked =
    ids.length > 0 && shown.filter(selectable).every((r) => ids.includes(r.id));
  const text = QUEUE_TEXT[queue];
  // Several requests for the same product: their sum, so it's clear
  // whether the stock covers all of them before approving one.
  const totals = new Map<number, { quantity: number; count: number }>();
  for (const r of shown) {
    const t = totals.get(r.product.id) ?? { quantity: 0, count: 0 };
    totals.set(r.product.id, {
      quantity: t.quantity + r.quantity,
      count: t.count + 1,
    });
  }
  for (const [id, t] of totals) if (t.count < 2) totals.delete(id);

  return (
    <Card component='section' padding='sm' aria-label='Kërkesat për material'>
      {/* The two lists as tabs, with the ⓘ explaining the open one. */}
      <Box className='mb-4 flex items-center gap-2'>
        <Tabs
          value={queue}
          onChange={(v) => v && onQueueChange(v as Queue)}
          className='min-w-0 flex-1'
        >
          <Tabs.List>
            {(['pending', 'approved'] as const).map((q) => (
              <Tabs.Tab
                key={q}
                value={q}
                rightSection={
                  counts[q] > 0 ? (
                    <Badge
                      size='sm'
                      circle
                      variant='light'
                      color={q === 'pending' ? 'warning' : 'info'}
                      aria-label={`${counts[q]}`}
                    >
                      {counts[q]}
                    </Badge>
                  ) : undefined
                }
              >
                {QUEUE_TEXT[q].title}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs>
        <Tooltip label={text.help} multiline w={280} withArrow>
          <ActionIcon
            variant='subtle'
            color='gray'
            radius='xl'
            aria-label={text.help}
          >
            <IconInfoCircle size={18} />
          </ActionIcon>
        </Tooltip>
      </Box>
      <LoadState
        loading={isLoading}
        error={isError ? STOCK_LOAD_ERRORS.requests : null}
        empty={null}
      >
        {shown.length === 0 ? (
          <Callout tone='success' icon={IconCircleCheck}>
            {text.empty}
          </Callout>
        ) : (
          <>
            {/* Select all, or — once something is picked — what to do with it. */}
            <Box className='sticky top-0 z-[1] -mx-1 mb-1 flex min-h-10 items-center gap-3 rounded-lg bg-surface px-1'>
              <Checkbox
                size='sm'
                checked={allPicked}
                indeterminate={ids.length > 0 && !allPicked}
                onChange={() => (ids.length > 0 ? setIds([]) : selectAll())}
                aria-label='Zgjidh të gjitha'
              />
              {ids.length === 0 ? (
                <Text className='text-xs text-secondary'>
                  Zgjidh disa për t’i bërë njëherësh
                </Text>
              ) : (
                <Box className='flex flex-1 flex-wrap items-center justify-between gap-2'>
                  <Text className='text-sm font-medium text-default'>
                    {ids.length} të zgjedhura
                  </Text>
                  <Box className='flex gap-1.5'>
                    <Button
                      size='xs'
                      radius='xl'
                      variant='subtle'
                      color='gray'
                      onClick={() => setIds([])}
                    >
                      Pastro
                    </Button>
                    <Button
                      size='xs'
                      radius='xl'
                      color={queue === 'pending' ? 'success' : 'primary'}
                      leftSection={
                        queue === 'pending' ? (
                          <IconCheck size={14} aria-hidden />
                        ) : (
                          <IconPackageExport size={14} aria-hidden />
                        )
                      }
                      onClick={() => setConfirming(true)}
                    >
                      {text.bulk}
                    </Button>
                  </Box>
                </Box>
              )}
            </Box>
            <Box
              component='ul'
              className='-mb-3 divide-y divide-line border-t border-line'
            >
              {shown.map((r) => {
                const checked = ids.includes(r.id);
                return (
                  <RequestRow
                    key={r.id}
                    request={r}
                    product={productById.get(r.product.id)}
                    queue={queue}
                    enough={enoughAlone(r)}
                    total={totals.get(r.product.id) ?? null}
                    checked={checked}
                    selectable={checked || selectable(r)}
                    onCheck={(on) =>
                      setIds(
                        on ? [...ids, r.id] : ids.filter((id) => id !== r.id),
                      )
                    }
                  />
                );
              })}
            </Box>
          </>
        )}
      </LoadState>
      <BulkDecideModal
        requests={selected}
        opened={confirming}
        action={queue === 'pending' ? 'approve' : 'issue'}
        onClose={() => setConfirming(false)}
        onDone={() => {
          setConfirming(false);
          setIds([]);
        }}
      />
    </Card>
  );
};

export default RequestQueue;
