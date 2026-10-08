import type { UserKind } from './field';
import type { StockRole } from './stock';

export interface IAuthUser {
  id: number;
  fullName: string;
  email: string;
  createdAt: string;
  /** The person in Company structure this login belongs to. */
  employee: { id: number; fullName: string; role: string } | null;
  /**
   * What this login may do in the stock workspace. Missing on sessions
   * saved before the stock module existed (see useStockPermissions).
   */
  stockRole?: StockRole;
  /**
   * STAFF (email login) or FIELD_WORKER (the contractor's phone + PIN
   * login, /terren). Missing on older sessions: treat as STAFF.
   */
  kind?: UserKind;
  /** Field workers' login phone ("+38344…"). */
  phone?: string | null;
}

/** What nestjs-api's /auth/login and /auth/register return. */
export interface AuthResponse {
  accessToken: string;
  user: IAuthUser;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload extends LoginPayload {
  fullName: string;
}

export type UpdateProfilePayload = Partial<
  Pick<IAuthUser, 'fullName' | 'email'>
> & {
  /** Link this login to a person in Company structure (null unlinks). */
  employeeId?: number | null;
};

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}
