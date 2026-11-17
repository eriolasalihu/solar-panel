import { Avatar, Box, Collapse } from '@mantine/core';
import { useState } from 'react';
import { Panel } from '@/components/common';
import type { IWaitItem } from '@/interfaces';
import { pluralize } from '@/utils';
import { FoldButton, StockRule, WaitRow } from '@/components/projects';

/** Two requests show; the rest fold under "+ 1 tjetër". */
const FOLD_AFTER = 2;

/**
 * "Stoku · miratimet": the stock requests waiting for the stock's
 * approval, the longest wait first, with how long each has waited, then
 * the stock rule in three steps. The same lines "Në pritje" showed under
 * "Stoku"; nothing new is asked of the server.
 */
const StockApprovals = ({
  waits,
  className,
}: {
  /** Only the stock requests (source STOCK_REQUEST). */
  waits: IWaitItem[];
  className?: string;
}) => {
  const [open, setOpen] = useState(false);
  const sorted = [...waits].sort((a, b) => b.days - a.days);
  const shown = sorted.slice(0, FOLD_AFTER);
  const rest = sorted.slice(FOLD_AFTER);
  const who = sorted[0]?.who ?? 'Stoku';

  return (
    <Panel
      title={`${who} · miratimet`}
      description={`${pluralize(waits.length, 'pret', 'presin')} te ${who}`}
      className={className}
      action={
        <Avatar
          name={who}
          color='initials'
          variant='light'
          size={36}
          radius={11}
          aria-hidden
          classNames={{ placeholder: 'text-xs font-bold' }}
        />
      }
    >
      <Box component='ul' className='flex flex-col gap-2'>
        {shown.map((wait) => (
          <WaitRow key={wait.key} wait={wait} />
        ))}
      </Box>
      {rest.length > 0 && (
        <>
          <Collapse in={open}>
            <Box component='ul' className='mt-2 flex flex-col gap-2'>
              {rest.map((wait) => (
                <WaitRow key={wait.key} wait={wait} />
              ))}
            </Box>
          </Collapse>
          <FoldButton
            open={open}
            rest={rest.length}
            onToggle={() => setOpen((o) => !o)}
          />
        </>
      )}
      <StockRule />
    </Panel>
  );
};

export default StockApprovals;
