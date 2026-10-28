/**
 * Who sees what follows the login's role, set by an admin on
 * "Përdoruesit" (see STOCK_ROLE_LABELS): Administrator gets everything,
 * Menaxher i stokut the short stock menu, Punonjës and Vetëm shikim the
 * rest. Only the owners' right to give tasks still follows the job title
 * in Company structure; the API checks the same word (its OWNER_ROLE), so
 * keep it identical on both sides.
 */

/** The owners (Edon, Vigan): they give tasks to the team. */
export const OWNER_ROLE = 'Pronar';
