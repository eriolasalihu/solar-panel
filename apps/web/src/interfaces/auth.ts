import type { StockRole } from './stock';

/** STAFF logs in with email; FIELD_WORKER (the contractor's reporter) with phone + PIN. */
export enum UserKind {
  STAFF = 'STAFF',
  FIELD_WORKER = 'FIELD_WORKER',
}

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
  /** "Financa" in Stoku doganor. Missing on older sessions: false. */
  customsFinance?: boolean;
  /**
   * STAFF (email login) or FIELD_WORKER (the reporter's phone + PIN
   * login, /raportuesi). Missing on older sessions: treat as STAFF.
   */
  kind?: UserKind;
  /** Field reporters' login phone ("+38344…"). */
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

/** POST /auth/pin-login (phone as typed: 044…, +383 44…, 38344…). */
export interface PinLoginPayload {
  phone: string;
  pin: string;
}

/** Same as the email login (user.kind = FIELD_WORKER). */
export type PinLoginResponse = AuthResponse;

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
