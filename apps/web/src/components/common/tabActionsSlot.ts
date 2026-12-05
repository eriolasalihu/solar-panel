import { createContext } from 'react';

/**
 * Where a page's tab bar keeps room for the open tab's own buttons (the
 * project's profile does). Null outside such a page.
 */
export const TabActionsSlot = createContext<HTMLElement | null>(null);
