import { Box } from '@mantine/core';
import { useState } from 'react';
import { useEngineerStock, useEngineerToday } from '@/api/queries';
import { Panel } from '@/components/common';
import { ConfirmPickupModal, WaitingCard } from '@/components/engineer';
import { WaitingAction } from '@/interfaces';
import { pluralize } from '@/utils';

/**
 * "Pret nga ti": what others wait on from the person signed in (material
 * the stock approved, ready to pick up), each with the one button that
 * does it. Hidden when nobody waits.
 */
const WaitingOnMe = () => {
  const { data: today } = useEngineerToday();
  const { data: stock } = useEngineerStock();
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const confirming = stock?.requests.find((r) => r.id === confirmId) ?? null;

  // Only the pickups to confirm: tasks are on "Detyrat e mia" above. By
  // the action, not by a missing requestId, so it holds whether or not
  // the API still sends task items (it is dropping them).
  const waiting = (today?.waiting ?? []).filter(
    (w) => w.action === WaitingAction.CONFIRM_PICKUP,
  );
  if (waiting.length === 0) return null;

  return (
    <>
      <Panel
        title='Pret nga ti'
        description={`${pluralize(waiting.length, 'gjë', 'gjëra')} që të tjerët presin nga ti`}
      >
        {/* One thing waiting takes the whole width; more sit two abreast. */}
        <Box
          component='ul'
          className={`grid gap-3${waiting.length > 1 ? ' xl:grid-cols-2' : ''}`}
        >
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
