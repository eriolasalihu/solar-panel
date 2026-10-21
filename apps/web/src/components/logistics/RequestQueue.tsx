import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Checkbox,
  Popover,
  Tabs,
  Text,
} from '@mantine/core';
import {
  IconCheck,
  IconCircleCheck,
  IconInfoCircle,
  IconPackageExport,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useStockProductMap } from '@/api/queries';
import { Callout, Card, LoadState } from '@/components/common';
import { STOCK_LOAD_ERRORS } from '@/config';
import { useRequestQueues, useRequestSelection } from '@/hooks';
import type { StockRequestQueue } from '@/interfaces';
import BulkDecideModal from './BulkDecideModal';
import RequestRow from './RequestRow';

const QUEUE_TEXT: Record<
  StockRequestQueue,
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

/** What a tab's count badge says to a screen reader. */
const COUNT_LABEL: Record<StockRequestQueue, (n: number) => string> = {
  pending: (n) => `${n} presin`,
  approved: (n) => `${n} në listë`,
};

/**
 * The stock manager's request queue, one list at a time, picked with the
 * tabs on top (with their counts): what waits for his answer, or what he
 * approved and is still in the warehouse. Oldest first, with how long each
 * one waited; several can be ticked and done with one confirmation. The ⓘ
 * opens on a tap (not a hover tooltip) so phones get the help too.
 */
const RequestQueue = ({
  queue,
  onQueueChange,
}: {
  queue: StockRequestQueue;
  onQueueChange: (queue: StockRequestQueue) => void;
}) => {
  const lists = useRequestQueues();
  const { data: productById } = useStockProductMap();
  const [confirming, setConfirming] = useState(false);
  const shown = lists[queue];
  const pick = useRequestSelection(shown, productById, queue);
  const { ids, allPicked } = pick;
  const text = QUEUE_TEXT[queue];

  return (
    <Card component='section' padding='sm' aria-label='Kërkesat për material'>
      {/* The two lists as tabs, with the ⓘ explaining the open one. */}
      <Box className='mb-4 flex items-center gap-2'>
        <Tabs
          value={queue}
          onChange={(v) => v && onQueueChange(v as StockRequestQueue)}
          className='min-w-0 flex-1'
        >
          <Tabs.List>
            {(['pending', 'approved'] as const).map((q) => {
              const n = lists[q].length;
              return (
                <Tabs.Tab
                  key={q}
                  value={q}
                  rightSection={
                    n > 0 ? (
                      <Badge
                        size='sm'
                        circle
                        variant='light'
                        color={q === 'pending' ? 'warning' : 'info'}
                        aria-label={COUNT_LABEL[q](n)}
                      >
                        {n}
                      </Badge>
                    ) : undefined
                  }
                >
                  {QUEUE_TEXT[q].title}
                </Tabs.Tab>
              );
            })}
          </Tabs.List>
        </Tabs>
        <Popover width={280} withArrow shadow='md' position='bottom-end'>
          <Popover.Target>
            <ActionIcon
              variant='subtle'
              color='gray'
              radius='xl'
              aria-label='Si funksionon kjo listë'
            >
              <IconInfoCircle size={18} />
            </ActionIcon>
          </Popover.Target>
          <Popover.Dropdown>
            <Text className='text-sm text-default'>{text.help}</Text>
          </Popover.Dropdown>
        </Popover>
      </Box>
      <LoadState
        loading={lists.isLoading}
        error={lists.isError ? STOCK_LOAD_ERRORS.requests : null}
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
                onChange={() =>
                  ids.length > 0 ? pick.clear() : pick.selectAll()
                }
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
                      onClick={pick.clear}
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
                    product={productById?.get(r.product.id)}
                    queue={queue}
                    enough={pick.enoughAlone(r)}
                    total={pick.totals.get(r.product.id) ?? null}
                    checked={checked}
                    selectable={checked || pick.selectable(r)}
                    onCheck={(on) => pick.toggle(r.id, on)}
                  />
                );
              })}
            </Box>
          </>
        )}
      </LoadState>
      <BulkDecideModal
        requests={pick.selected}
        opened={confirming}
        action={queue === 'pending' ? 'approve' : 'issue'}
        onClose={() => setConfirming(false)}
        onDone={() => {
          setConfirming(false);
          pick.clear();
        }}
      />
    </Card>
  );
};

export default RequestQueue;
