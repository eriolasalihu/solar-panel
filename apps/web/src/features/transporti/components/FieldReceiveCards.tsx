import { Box, Button, Text } from '@mantine/core';
import { IconTruckDelivery } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { formatWeekdayDate } from '@/utils';
import { useReady, useTransportiField, useTransportSot } from '../queries';
import { fieldReceivePath, fieldReturnPath } from '../routes';
import { windowText } from '../text';

/**
 * The field reporter's «Prano sot» (blueprint §8: he receives for the own
 * site, without prices): tomorrow's «Gati për pranim» and today's truck.
 * Shown on /raportuesi only while Transporti is on and something comes.
 */
const FieldReceiveCards = ({ projectId }: { projectId?: number | null }) => {
  const { on } = useTransportiField();
  const sot = useTransportSot(on);
  const ready = useReady();
  const cards = sot.data?.receive ?? [];
  if (!on || (!cards.length && !projectId)) return null;
  return (
    <Box
      component='section'
      aria-label='Transporti'
      className='flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4'
    >
      <Box className='flex items-center gap-2'>
        <IconTruckDelivery size={20} className='text-info-fg' aria-hidden />
        <Text className='text-base font-bold text-default'>
          {cards.length ? 'Materiali që vjen' : 'Transporti'}
        </Text>
      </Box>
      {cards.map((c) => {
        const onRoad = c.status === 'NE_RRUGE';
        return (
          <Box
            key={c.id}
            className='flex flex-col gap-2 rounded-xl bg-surface-muted p-3'
          >
            <Text className='text-sm font-semibold text-default'>
              {c.number} · {formatWeekdayDate(c.day)}, {windowText(c)}
            </Text>
            <Text className='text-sm text-secondary'>
              {c.pallets ? `${c.pallets} paleta · ` : ''}
              {c.vehicle}
              {onRoad ? ' · në rrugë' : ''}
            </Text>
            {onRoad ? (
              <Button
                component={Link}
                to={fieldReceivePath(c.id)}
                size='md'
                radius='lg'
              >
                Prano materialin
              </Button>
            ) : c.readyAt ? (
              <Text className='text-sm text-success-fg'>
                Gati për pranim: u konfirmua.
              </Text>
            ) : (
              <Button
                size='md'
                radius='lg'
                variant='light'
                loading={ready.isPending}
                onClick={() => ready.mutate({ id: c.id })}
              >
                Gati për pranim
              </Button>
            )}
          </Box>
        );
      })}
      {projectId ? (
        <Button
          component={Link}
          to={fieldReturnPath(projectId)}
          size='md'
          radius='lg'
          variant='default'
        >
          Kthe material
        </Button>
      ) : null}
    </Box>
  );
};

export default FieldReceiveCards;
