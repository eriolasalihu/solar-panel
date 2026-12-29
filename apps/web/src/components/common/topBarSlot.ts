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

/**
 * The page's name the dark top bar shows (the open menu item's name), so a
 * page header with the same title doesn't say it twice. Null on a phone,
 * whose bar shows the brand instead.
 */
export const TopBarTitle = createContext<string | null>(null);
