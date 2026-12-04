import { Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Panel, StatusPill } from '@/components/common';
import type { StatusLook } from '@/config/tones';
import type { DecisionKind } from '../api/transporti';
import { useTransportDecisions, useTransportiMe } from '../queries';
import { tripPath } from '../routes';
import { BOUNCED_LOOK, DAMAGE_LOOK, HELD_LOOK, LATE_LOOK } from '../text';

const LOOKS: Record<DecisionKind, StatusLook> = {
  HELD: HELD_LOOK,
  BOUNCED: BOUNCED_LOOK,
  LATE: LATE_LOOK,
  DAMAGE: DAMAGE_LOOK,
  MISSING: { ...LATE_LOOK, label: 'Mungesë', tone: 'warning' },
  EXTRA: { ...HELD_LOOK, label: 'Shtesë', tone: 'info' },
};

/**
 * «Kërkon vendimin tënd» (blueprint §7 Pasqyra): a held trip, a truck
 * that could not unload or is late, a damaged delivery, missing pieces,
 * an extra cost. The urgent ones (the field phase would stop) first.
 * Nothing when Transporti is off or nothing waits.
 */
const TransportDecisions = ({ compact = false }: { compact?: boolean }) => {
  const { me, on } = useTransportiMe();
  const may = on && (me.can.plan || me.can.seeCost);
  const query = useTransportDecisions(may);
  const rows = query.data ?? [];
  if (!may || !rows.length) return null;
  return (
    <Panel
      title='Kërkon vendimin tënd · Transporti'
      description='Çka pret Besin ose pronarët.'
      compact={compact}
    >
      <Box className='flex flex-col divide-y divide-line'>
        {rows.map((d) => (
          <Link
            key={d.key}
            to={tripPath(d.tripId)}
            className='flex items-start gap-3 py-2.5 hover:bg-surface-muted'
          >
            <StatusPill look={LOOKS[d.kind]} size='sm' />
            <Box className='min-w-0 flex-1'>
              <Text className='text-sm font-semibold text-default'>
                {d.title}
                {d.urgent && (
                  <span className='ml-2 text-xs font-semibold text-danger-fg'>
                    faza mund të ndalet
                  </span>
                )}
              </Text>
              <Text className='text-sm text-secondary'>{d.body}</Text>
            </Box>
          </Link>
        ))}
      </Box>
    </Panel>
  );
};

export default TransportDecisions;
