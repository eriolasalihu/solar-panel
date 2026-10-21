/**
 * Who sees what follows the job title in Company structure (the person a
 * login is linked to), not a separate permission list: change someone's
 * title there and their menu and rights follow. Admins (stockRole ADMIN)
 * always get everything. The API checks the same titles (its OWNER_ROLE
 * and LOGISTICS_ROLE), so keep the words identical on both sides.
 */

/** The owners (Edon, Vigan): they give tasks to the team. */
export const OWNER_ROLE = 'Pronar';

/**
 * The stock manager (Besi): logistics, so the menu keeps only what that
 * job needs (Sot, Raporti javor, Stoku, Profili) and the rest of the app
 * opens "Sot" (LogisticsGuard).
 */
export const LOGISTICS_ROLE = 'Menaxher i stokut';
