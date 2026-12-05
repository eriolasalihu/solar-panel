import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { TabActionsSlot } from './tabActionsSlot';

/**
 * A tab's main buttons, shown on the tab bar's row, right of the tabs,
 * instead of a row of their own. Where there is no such row they stay
 * where they are written.
 */
export const TabActions = ({ children }: { children: ReactNode }) => {
  const slot = useContext(TabActionsSlot);
  if (!slot) {
    return <div className='flex flex-wrap justify-end gap-2'>{children}</div>;
  }
  return createPortal(children, slot);
};
