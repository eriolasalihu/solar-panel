import { Box } from '@mantine/core';
import { useState } from 'react';
import { useEngineerStock, useEngineerToday } from '@/api/queries';
import { Panel } from '@/components/common';
import { ConfirmPickupModal, WaitingCard } from '@/components/engineer';
import { pluralize } from '@/utils';

/**
 * "Pret nga ti": what others wait on from the person signed in (material
 * Besi approved, ready to pick up; tasks from meetings), each with the
 * one button that does it. Hidden when nobody waits.
 */
const WaitingOnMe = () => {
  const { data: today } = useEngineerToday();
  const { data: stock } = useEngineerStock();
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const confirming = stock?.requests.find((r) => r.id === confirmId) ?? null;

  // Tasks are on "Detyrat e mia" above; here only pickups and the like.
  const waiting = (today?.waiting ?? []).filter((w) => w.requestId !== null);
  if (waiting.length === 0) return null;

  return (
    <>
      <Panel
        title='Pret nga ti'
        description={`${pluralize(waiting.length, 'gjë', 'gjëra')} që të tjerët presin nga ti`}
        compact
      >
        <Box component='ul' className='grid gap-3 xl:grid-cols-2'>
          {waiting.map((item) => (
            <li key={item.id}>
              <WaitingCard
                item={item}
                onConfirm={(i) => setConfirmId(i.requestId)}
              />
            </li>
          ))}
        </Box>
      </Panel>
      <ConfirmPickupModal
        request={confirming}
        onClose={() => setConfirmId(null)}
      />
    </>
  );
};

export default WaitingOnMe;
