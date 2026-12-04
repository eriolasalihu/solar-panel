import { Box, Button, Text } from '@mantine/core';
import { IconTruckDelivery } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { formatWeekdayDate } from '@/utils';
import { useCustomsLink, useTransportiMe } from '../queries';
import { planPath, requestPath, tripPath } from '../routes';
import { TRIP_LOOKS } from '../text';

/**
 * L4 Stoku → Doganor: "«Zhdogano dhe dërgo» becomes a trip of the kind
 * «Direkt nga dogana»; «Ndjekja e dërgesës» is that trip's own page."
 */
const CustomsTransportLink = ({
  number,
  projectId,
}: {
  number: string;
  projectId: number | null;
}) => {
  const { on, me } = useTransportiMe();
  const query = useCustomsLink(number, on);
  const link = query.data;
  if (!on || !link) return null;
  if (link.trip) {
    const t = link.trip;
    return (
      <Box className='mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-surface-muted p-3'>
        <IconTruckDelivery size={18} className='text-info-fg' aria-hidden />
        <Text className='text-sm text-default'>
          <strong>{t.number}</strong> · {TRIP_LOOKS[t.status].label} ·{' '}
          {formatWeekdayDate(t.day)}, {t.windowFrom}–{t.windowTo}
        </Text>
        <Button size='xs' variant='light' component={Link} to={tripPath(t.id)}>
          Ndjekja e dërgesës
        </Button>
      </Box>
    );
  }
  if (link.request) {
    return (
      <Box className='mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-surface-muted p-3'>
        <Text className='text-sm text-default'>
          Kërkesa <strong>{link.request.number}</strong> pret planin e Besit.
        </Text>
        {me.can.plan && (
          <Button
            size='xs'
            variant='light'
            component={Link}
            to={planPath(link.request.id)}
          >
            Planifiko
          </Button>
        )}
      </Box>
    );
  }
  if (!projectId || !me.can.ask) return null;
  return (
    <Box className='mt-3 flex flex-wrap items-center gap-3'>
      <Button
        size='sm'
        component={Link}
        to={`${requestPath(projectId)}?dogana=${encodeURIComponent(number)}`}
        leftSection={<IconTruckDelivery size={16} />}
      >
        Zhdogano dhe dërgo
      </Button>
      <Text className='text-xs text-secondary'>
        Bëhet transport «Direkt nga dogana» te Transporti.
      </Text>
    </Box>
  );
};

export default CustomsTransportLink;
