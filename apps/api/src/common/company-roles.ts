import { StockRole } from '@prisma/client';

// Access follows the login's role (User.stockRole), set by an admin on
// "Përdoruesit": Administrator (ADMIN), Menaxher i stokut (MANAGER),
// Punonjës (REQUESTER), Vetëm shikim (VIEWER). Only the owners' right to
// give tasks still follows the job title in Company structure, matched
// exactly as written there (the web app has the same word).

/** The owners (Edon, Vigan): they give tasks to the team. */
export const OWNER_ROLE = 'Pronar';

/** What the checks below need of a login (as loaded with its employee). */
export interface RoleUser {
  stockRole: StockRole;
  employee: { role: string } | null;
}

/** Select this on a user to call the helpers below. */
export const roleUserSelect = {
  stockRole: true,
  employee: { select: { role: true } },
} as const;

export const isAdmin = (user: RoleUser | null | undefined) =>
  user?.stockRole === StockRole.ADMIN;

/** Linked to an owner in Company structure. */
export const isOwner = (user: RoleUser | null | undefined) =>
  user?.employee?.role === OWNER_ROLE;

/** The stock manager ("Menaxher i stokut"): a short menu, stock only. */
export const isLogistics = (user: RoleUser | null | undefined) =>
  user?.stockRole === StockRole.MANAGER;
