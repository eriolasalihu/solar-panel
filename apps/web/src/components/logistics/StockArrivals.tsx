import { Box, Button, Text } from '@mantine/core';
import { IconArrowRight, IconTruckDelivery } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { useShipments } from '@/api/queries';
import { IconTile, LoadState, Panel, TagPill } from '@/components/common';
import { STOCK_LOAD_ERRORS } from '@/config';
import { useStockActions, useStockPermissions } from '@/hooks';
import { ShipmentStatus } from '@/interfaces';
import { stockTabPath } from '@/routes/paths';
import { daysUntil, formatDayLabel, formatQuantity } from '@/utils';

/** "në 3 ditë" / "sot" / "vonon 2 ditë" (red). */
const when = (expectedAt: string) => {
  const days = daysUntil(expectedAt);
  if (days < 0) return { text: `vonon ${-days} ditë`, late: true };
  if (days === 0) return { text: 'sot', late: false };
  if (days === 1) return { text: 'nesër', late: false };
  return { text: `në ${days} ditë`, late: false };
};

/**
 * "Malli që vjen" on the stock manager's Sot: the shipments on their way,
 * the soonest first, one line each (when, what it carries) and, for
 * admins, "Malli arriti". The full cards are on the stock page's tab.
 */
const StockArrivals = () => {
  const open = useStockActions();
  // Only admins mark a shipment as arrived; the stock manager is told.
  const { isAdmin } = useStockPermissions();
  const { data = [], isLoading, isError } = useShipments();
  // To the depot only: goods straight to a site never pass through it.
  const coming = data
    .filter((s) => s.status === ShipmentStatus.IN_TRANSIT && s.project === null)
    .sort((a, b) => a.expectedAt.localeCompare(b.expectedAt));

  return (
    <Panel
      title='Malli që vjen'
      compact
      action={
        <Button
          component={Link}
          to={stockTabPath('shipments')}
          variant='subtle'
          size='sm'
          rightSection={<IconArrowRight size={16} aria-hidden />}
        >
          Të gjitha
        </Button>
      }
    >
      <LoadState
        loading={isLoading}
        error={isError ? STOCK_LOAD_ERRORS.shipments : null}
        empty={coming.length === 0 && 'Asnjë dërgesë në rrugë.'}
      >
        <Box component='ul' className='-my-2 divide-y divide-line'>
          {coming.map((s) => {
            const w = when(s.expectedAt);
            return (
              <Box
                component='li'
                key={s.id}
                className='flex items-start gap-3 py-2.5'
              >
                <IconTile
                  icon={IconTruckDelivery}
                  tone='info'
                  size='md'
                  round
                />
                <Box className='min-w-0 flex-1'>
                  <Box className='flex items-start justify-between gap-2'>
                    <Text className='text-sm font-medium leading-snug text-default'>
                      {s.name}
                    </Text>
                    <TagPill label={w.text} tone={w.late ? 'danger' : 'info'} />
                  </Box>
                  <Text className='text-xs text-secondary'>
                    {formatDayLabel(s.expectedAt)}
                  </Text>
                  {s.lines.length > 0 && (
                    <Box
                      component='ul'
                      className='mt-1.5 flex flex-col gap-0.5'
                    >
                      {s.lines.map((l) => (
                        <Text
                          component='li'
                          key={l.id}
                          className='truncate text-xs text-default'
                        >
                          <span className='font-semibold tabular-nums'>
                            {formatQuantity(l.quantity, l.product.unit)}
                          </span>{' '}
                          {l.product.name}
                        </Text>
                      ))}
                    </Box>
                  )}
                  {isAdmin && (
                    <Button
                      size='xs'
                      radius='xl'
                      color='success'
                      variant='light'
                      className='mt-2'
                      onClick={() => open({ kind: 'receive', shipment: s })}
                    >
                      Malli arriti
                    </Button>
                  )}
                </Box>
              </Box>
            );
          })}
        </Box>
      </LoadState>
    </Panel>
  );
};

export default StockArrivals;
