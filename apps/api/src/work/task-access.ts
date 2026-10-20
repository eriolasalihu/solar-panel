import { StockRole } from '@prisma/client';

/**
 * Company structure's title for the owners (Edon, Vigan): they give tasks
 * to the team. Admins may too (they run the app).
 */
export const OWNER_ROLE = 'Pronar';

export const canAssignTasks = (user: {
  stockRole: StockRole;
  employee: { role: string } | null;
}) => user.stockRole === StockRole.ADMIN || user.employee?.role === OWNER_ROLE;

export const NOT_OWNER_MESSAGE =
  'Vetëm Edon dhe Vigan mund t’u japin detyra të tjerëve.';
