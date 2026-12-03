import { Box, Collapse, UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { useState } from 'react';
import { useEngineerStock, useEngineerToday } from '@/api/queries';
import { ConfirmPickupModal, WaitingCard } from '@/components/engineer';
import { WaitingAction, type IWaitingItem } from '@/interfaces';

/** More banners than this: the first ones show, the rest fold under them. */
const SHOWN = 2;

/**
 * "Pret nga ti": what others wait on from the person signed in (material
 * the stock approved, ready to pick up), each as its own banner with the
 * one button that does it. Hidden when nobody waits; how many wait is on
 * the page's first number. A long list shows its first two and folds the
 * rest ("+ 5 të tjera"), so the day under it stays within reach.
 */
const WaitingOnMe = () => {
  const { data: today } = useEngineerToday();
  const { data: stock } = useEngineerStock();
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const confirming = stock?.requests.find((r) => r.id === confirmId) ?? null;

  // The pickups to confirm and the offers to decide: tasks are on
  // "Detyrat e mia" above. By
  // the action, not by a missing requestId, so it holds whether or not
  // the API still sends task items (it is dropping them).
  const waiting = (today?.waiting ?? []).filter(
    (w) =>
      w.action === WaitingAction.CONFIRM_PICKUP ||
      w.action === WaitingAction.DECIDE_OFFER,
  );
  if (waiting.length === 0) return null;

  const banner = (item: IWaitingItem) => (
    <li key={`${item.action}-${item.id}`}>
      <WaitingCard item={item} onConfirm={(i) => setConfirmId(i.requestId)} />
    </li>
  );
  const rest = waiting.slice(SHOWN);

  return (
    <>
      <Box component='section' aria-label='Pret nga ti'>
        <Box component='ul' className='flex flex-col gap-3'>
          {waiting.slice(0, SHOWN).map(banner)}
        </Box>
        {rest.length > 0 && (
          <>
            <Collapse in={open}>
              <Box component='ul' className='mt-3 flex flex-col gap-3'>
                {rest.map(banner)}
              </Box>
            </Collapse>
            <UnstyledButton
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className='mt-2 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-control bg-primary-soft px-3 text-sub font-bold text-primary-fg hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
            >
              <IconChevronDown
                size={16}
                aria-hidden
                className={`transition-transform ${open ? 'rotate-180' : ''}`}
              />
              {open ? 'Më pak' : `+ ${rest.length} të tjera`}
            </UnstyledButton>
          </>
        )}
      </Box>
      <ConfirmPickupModal
        request={confirming}
        onClose={() => setConfirmId(null)}
      />
    </>
  );
};

export default WaitingOnMe;
