import type { StockRole } from './stock';

/** The login's place in Terreni (docs/terreni-toke/access-matrix.md); admins and owners have everything regardless. */
export enum TerreniRole {
  NONE = 'NONE',
  INXHINIER = 'INXHINIER',
  INXHINIER_ASISTENT = 'INXHINIER_ASISTENT',
  LEXUES = 'LEXUES',
}

/** An office login on "Përdoruesit" (GET /users; admins only). */
export interface IAppUser {
  id: number;
  fullName: string;
  email: string;
  /** What they may do in the whole app (see STOCK_ROLE_LABELS). */
  role: StockRole;
  /** What they may do in Terreni (TERRENI_ROLE_LABELS); NONE on older rows. */
  terreniRole?: TerreniRole;
  /** "Financa" in Stoku doganor: pays customs and sees the amounts. */
  customsFinance?: boolean;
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
  terreniRole?: TerreniRole;
  customsFinance?: boolean;
  employeeId: number | null;
}

/** PATCH /users/:id: only what changes. Deactivating needs confirm: true. */
export interface UpdateUserPayload {
  fullName?: string;
  email?: string;
  role?: StockRole;
  terreniRole?: TerreniRole;
  customsFinance?: boolean;
  employeeId?: number | null;
  active?: boolean;
  confirm?: boolean;
}

// ---------- Field reporters (phone + PIN logins) ----------
// The shared Terreni contract carries them (GET/POST/PATCH /terreni/reporters).
export type {
  ReporterInput,
  ReporterPatchInput,
  ReporterView,
} from '@/features/terreni/shared/terreni-types';
