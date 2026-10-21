import { StockRole } from '@prisma/client';

// Access follows the job title in Company structure: a login linked to an
// employee with one of these titles gets that person's rights. The titles
// are matched exactly as written there (the web app has the same names).

/** The owners (Edon, Vigan): they give tasks to the team. */
export const OWNER_ROLE = 'Pronar';

/** The stock manager: a short menu, stock only. */
export const LOGISTICS_ROLE = 'Menaxher i stokut';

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

/**
 * The stock manager, not an admin: an admin with that title still sees
 * everything (he runs the app).
 */
export const isLogistics = (user: RoleUser | null | undefined) =>
  !!user && !isAdmin(user) && user.employee?.role === LOGISTICS_ROLE;
