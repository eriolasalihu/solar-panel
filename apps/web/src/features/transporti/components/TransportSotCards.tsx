import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { Panel, StatusPill } from '@/components/common';
import { formatWeekdayDate } from '@/utils';
import type { SotCard } from '../api/transporti';
import { useTransportiMe, useTransportSot } from '../queries';
import { loadPath, planPath, receivePath } from '../routes';
import { formatWeight } from '../shared/transporti-load';
import {
  CUSTOMS_LOOK,
  KIND_LABEL,
  loadText,
  TRIP_LOOKS,
  WAITING_LOOK,
  windowText,
} from '../text';

const when = (card: { day: string }, today: string) =>
  card.day === today
    ? 'Sot'
    : card.day < today
      ? `Vonesë · ${formatWeekdayDate(card.day)}`
      : 'Nesër';

const Row = ({
  to,
  title,
  sub,
  pill,
}: {
  to: string;
  title: string;
  sub: string;
  pill?: React.ReactNode;
}) => (
  <UnstyledButton
    component={Link}
    to={to}
    className='flex items-center justify-between gap-3 py-3'
  >
    <Box className='min-w-0'>
      <Text className='text-sm font-semibold text-default'>{title}</Text>
      <Text className='text-xs text-secondary'>{sub}</Text>
    </Box>
    <Box className='flex shrink-0 items-center gap-2'>
      {pill}
      <IconChevronRight size={16} aria-hidden />
    </Box>
  </UnstyledButton>
);

const tripLine = (c: SotCard) =>
  [
    c.project?.title,
    c.pallets
      ? loadText(
          { pallets: c.pallets, kg: c.kg, incomplete: false },
          formatWeight,
        )
      : null,
    c.plate ?? c.vehicle,
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * The two phone cards on Sot (blueprint §2): "Ngarko sot" for the depot,
 * "Prano sot" for the site's receiver (with tomorrow's "Gati për pranim"),
 * and, for Besi, the requests that wait for a plan. Nothing when the flag
 * is off or there is nothing to do.
 */
const TransportSotCards = () => {
  const { on } = useTransportiMe();
  const { data } = useTransportSot(on);
  if (!on || !data) return null;
  const { load, receive, unplanned, today } = data;
  if (!load.length && !receive.length && !unplanned.length) return null;

  return (
    <Box className='grid items-start gap-5 lg:grid-cols-2'>
      {receive.length > 0 && (
        <Panel title='Prano sot' compact>
          <Box className='divide-y divide-line'>
            {receive.map((c) => (
              <Row
                key={c.id}
                to={receivePath(c.id)}
                title={`${c.number} · ${when(c, today)} ${windowText(c)}`}
                sub={tripLine(c)}
                pill={
                  c.status === 'PLANIFIKUAR' && !c.readyAt ? (
                    <StatusPill
                      look={{ ...WAITING_LOOK, label: 'Gati për pranim?' }}
                      size='sm'
                    />
                  ) : (
                    <StatusPill look={TRIP_LOOKS[c.status]} size='sm' />
                  )
                }
              />
            ))}
          </Box>
        </Panel>
      )}
      {load.length > 0 && (
        <Panel title='Ngarko sot' compact>
          <Box className='divide-y divide-line'>
            {load.map((c) => (
              <Row
                key={c.id}
                to={
                  c.status === 'PLANIFIKUAR'
                    ? loadPath(c.id)
                    : receivePath(c.id)
                }
                title={`${c.number} · ${when(c, today)} ${windowText(c)}`}
                sub={`${c.kind === 'KTHIM' ? KIND_LABEL.KTHIM : c.kind === 'DIREKT_NGA_DOGANA' ? 'Dogana' : (c.from?.name ?? 'Depo')} → ${tripLine(c)}`}
                pill={
                  c.waitsCustoms ? (
                    <StatusPill look={CUSTOMS_LOOK} size='sm' />
                  ) : c.returnWaiting ? (
                    <StatusPill
                      look={{ ...WAITING_LOOK, label: 'Kthimi pret numërimin' }}
                      size='sm'
                    />
                  ) : c.readyAt ||
                    c.kind === 'KTHIM' ||
                    c.status !== 'PLANIFIKUAR' ? (
                    <StatusPill look={TRIP_LOOKS[c.status]} size='sm' />
                  ) : (
                    <StatusPill
                      look={{ ...WAITING_LOOK, label: 'Pa «gati»' }}
                      size='sm'
                    />
                  )
                }
              />
            ))}
          </Box>
        </Panel>
      )}
      {unplanned.length > 0 && (
        <Panel title={`Transport pa plan (${unplanned.length})`} compact>
          <Box className='divide-y divide-line'>
            {unplanned.map((r) => (
              <Row
                key={r.id}
                to={planPath(r.id)}
                title={`${r.number} · ${r.project.title}`}
                sub={`${r.kind === 'KTHIM' ? 'Kthim · ' : ''}${loadText(r.load, formatWeight)} · ${r.neededBy ? `deri ${formatWeekdayDate(r.neededBy)}` : 'pa afat'} · ${r.requestedBy.fullName}`}
                pill={
                  <StatusPill
                    look={{ ...WAITING_LOOK, label: `Pret ${r.waits}` }}
                    size='sm'
                  />
                }
              />
            ))}
          </Box>
        </Panel>
      )}
    </Box>
  );
};

export default TransportSotCards;
