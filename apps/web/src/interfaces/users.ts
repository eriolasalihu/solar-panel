import type { StockRole } from './stock';

/** An office login on "Përdoruesit" (GET /users; admins only). */
export interface IAppUser {
  id: number;
  fullName: string;
  email: string;
  /** What they may do in the whole app (see STOCK_ROLE_LABELS). */
  role: StockRole;
  /** false: can't log in any more; their history keeps the name. */
  active: boolean;
  createdAt: string;
  /** The person in Company structure this login belongs to. */
  employee: { id: number; fullName: string; role: string } | null;
}

/** POST /users */
export interface CreateUserPayload {
  fullName: string;
  email: string;
  password: string;
  role: StockRole;
  employeeId: number | null;
}

/** PATCH /users/:id: only what changes. Deactivating needs confirm: true. */
export interface UpdateUserPayload {
  fullName?: string;
  email?: string;
  role?: StockRole;
  employeeId?: number | null;
  active?: boolean;
  confirm?: boolean;
}
