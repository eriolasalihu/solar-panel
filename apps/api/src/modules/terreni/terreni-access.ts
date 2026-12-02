import { Prisma, StockRole, TerreniRole, UserKind } from '@prisma/client';
import {
  isAdmin,
  isLogistics,
  isOwner,
  OWNER_ROLE,
  RoleUser,
} from '../../common/company-roles';
import type {
  TerreniAccessLevel,
  TerreniCapabilities,
} from './shared/terreni-types';

// Who is what in Terreni (docs/terreni-toke/access-matrix.md), read fresh
// from the database on every request (TerreniGuard), never from the token:
//
//   ADMIN               stockRole ADMIN, or the owners (job title "Pronar")
//   INXHINIER           User.terreniRole INXHINIER (Rroni)
//   INXHINIER_ASISTENT  User.terreniRole INXHINIER_ASISTENT (Agoni)
//   LEXUES              User.terreniRole LEXUES, or the stock manager
//                       (stockRole MANAGER, "logjistika"): read-only
//   RAPORTUES           User.kind FIELD_WORKER (phone + PIN): own project only
//   NONE                everyone else (finance, sales…): no Terreni at all

/** What the checks below need of a login. */
export interface TerreniUser extends RoleUser {
  id: number;
  fullName: string;
  kind: UserKind;
  active: boolean;
  terreniRole: TerreniRole;
}

/** Select this on a user to call terreniAccessOf(). */
export const terreniUserSelect = {
  id: true,
  fullName: true,
  kind: true,
  active: true,
  stockRole: true,
  terreniRole: true,
  employee: { select: { role: true } },
} as const;

export function terreniAccessOf(
  user: TerreniUser | null | undefined,
): TerreniAccessLevel {
  if (!user || !user.active) return 'NONE';
  if (user.kind === UserKind.FIELD_WORKER) return 'RAPORTUES';
  if (isAdmin(user) || isOwner(user)) return 'ADMIN';
  if (user.terreniRole === TerreniRole.INXHINIER) return 'INXHINIER';
  if (user.terreniRole === TerreniRole.INXHINIER_ASISTENT) {
    return 'INXHINIER_ASISTENT';
  }
  if (user.terreniRole === TerreniRole.LEXUES || isLogistics(user)) {
    return 'LEXUES';
  }
  return 'NONE';
}

export type TerreniCapability = keyof TerreniCapabilities;

const CAPABILITIES: Record<TerreniCapability, TerreniAccessLevel[]> = {
  read: ['ADMIN', 'INXHINIER', 'INXHINIER_ASISTENT', 'LEXUES', 'RAPORTUES'],
  report: ['ADMIN', 'INXHINIER', 'INXHINIER_ASISTENT', 'RAPORTUES'],
  review: ['ADMIN', 'INXHINIER', 'INXHINIER_ASISTENT'],
  manage: ['ADMIN', 'INXHINIER'],
  audit: ['ADMIN'],
  archive: ['ADMIN', 'INXHINIER', 'INXHINIER_ASISTENT', 'LEXUES'],
};

export const hasCapability = (
  access: TerreniAccessLevel,
  capability: TerreniCapability,
) => CAPABILITIES[capability].includes(access);

export const capabilitiesOf = (
  access: TerreniAccessLevel,
): TerreniCapabilities => ({
  read: hasCapability(access, 'read'),
  report: hasCapability(access, 'report'),
  review: hasCapability(access, 'review'),
  manage: hasCapability(access, 'manage'),
  audit: hasCapability(access, 'audit'),
  archive: hasCapability(access, 'archive'),
});

/** Staff roles that may be given on "Përdoruesit" (not derived ones). */
export const ASSIGNABLE_TERRENI_ROLES: TerreniRole[] = [
  TerreniRole.NONE,
  TerreniRole.LEXUES,
  TerreniRole.INXHINIER_ASISTENT,
  TerreniRole.INXHINIER,
];

/** The reviewers a new report is announced to: engineers and admins. */
export const REVIEWER_WHERE: Prisma.UserWhereInput = {
  active: true,
  kind: UserKind.STAFF,
  OR: [
    { stockRole: StockRole.ADMIN },
    {
      terreniRole: {
        in: [TerreniRole.INXHINIER, TerreniRole.INXHINIER_ASISTENT],
      },
    },
  ],
};

/**
 * Who hears at once of a problem that stops work (SPEC §5.6): the
 * engineers and the admins (the owners), not the assistants.
 */
export const BLOCKING_WHERE: Prisma.UserWhereInput = {
  active: true,
  kind: UserKind.STAFF,
  OR: [
    { stockRole: StockRole.ADMIN },
    { terreniRole: TerreniRole.INXHINIER },
    { employee: { role: OWNER_ROLE } },
  ],
};

export const TERRENI_FORBIDDEN = 'Terreni nuk është i hapur për ju.';
export const TERRENI_NO_PERMISSION =
  'Nuk keni leje për këtë veprim në Terreni.';
export const TERRENI_NOT_MEMBER =
  'Nuk jeni anëtar i asnjë projekti në terren. Kontaktoni zyrën.';
export const TERRENI_OTHER_PROJECT =
  'Ky projekt nuk është i juaji: raportoni vetëm për projektin ku jeni anëtar.';
