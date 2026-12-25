import { createContext } from 'react';

/**
 * The left of the app's top bar, where a page puts where it is
 * ("Projektet / Demo · Fabrika Ferizaj"). Null on a phone's bar.
 */
export const TopBarSlot = createContext<HTMLElement | null>(null);

/**
 * The middle of the dark top bar (Stoku, from a tablet up), where the page
 * puts which stock is open. Null everywhere else.
 */
export const TopBarCenterSlot = createContext<HTMLElement | null>(null);
