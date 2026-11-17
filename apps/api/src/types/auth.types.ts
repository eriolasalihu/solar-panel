import { StockRole, UserKind } from '@prisma/client';

// What we put inside the token. Keep it small: it is readable by anyone
// who has the token (signed, not encrypted), so never put secrets here.
// Only the id: name and email can change while a token is still valid, so
// they are always read fresh from the database instead.
export interface JwtPayload {
  sub: number; // user id
}

// The user as the frontend sees it: never includes passwordHash or pinHash.
export interface PublicUser {
  id: number;
  fullName: string;
  email: string;
  createdAt: Date;
  /** STAFF (email + password) or FIELD_WORKER (phone + PIN, /terreni/my only). */
  kind: UserKind;
  phone: string | null;
  /** The subcontractor a field worker works for. */
  contractor: { id: number; name: string } | null;
  /** The person in Company structure this login belongs to, if linked. */
  employee: { id: number; fullName: string; role: string } | null;
  /** What this login may do in the Stock module. */
  stockRole: StockRole;
  /** "Financa" in Stoku doganor (customs.permissions.ts). */
  customsFinance: boolean;
}

export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}
