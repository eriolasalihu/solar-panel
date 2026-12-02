import { StockRole, TerreniRole, UserKind } from '@prisma/client';
import { isOwner, RoleUser } from '../../common/company-roles';

// Who is what in Ofertat (spec section 9, docs/ofertat/rights-matrix.md),
// read fresh from the database on every request (OfertatGuard), never from
// the token. The ONE place for it: the API checks and the flags the page
// gets (`can`) both read this.
//
//   PRONAR       job title "Pronar" (Edon, Vigan): everything; the only
//                ones who decide an approval (never their own offer)
//   ADMIN        stockRole ADMIN without that title: everything but deciding
//   KRYESOR      terreniRole INXHINIER (Rroni): costs, offers, the PDF at
//                shkalla 0 or once approved, technical limits, cost groups,
//                documents, recipes, catalogue
//   INXHINIER    terreniRole INXHINIER_ASISTENT (Agoni): offers without
//                prices (parts 1, 2, 5 and quantities); never a cost
//   FINANCA      customsFinance (Erza): reads everything, changes nothing
//   LOGJISTIKA   stockRole MANAGER (Besi): the list without values
//   NONE         field workers and everyone else

export type OfertatAccess =
  | 'PRONAR'
  | 'ADMIN'
  | 'KRYESOR'
  | 'INXHINIER'
  | 'FINANCA'
  | 'LOGJISTIKA'
  | 'NONE';

export interface OfertatUser extends RoleUser {
  id: number;
  fullName: string;
  kind: UserKind;
  active: boolean;
  terreniRole: TerreniRole;
  customsFinance: boolean;
}

export const ofertatUserSelect = {
  id: true,
  fullName: true,
  kind: true,
  active: true,
  stockRole: true,
  terreniRole: true,
  customsFinance: true,
  employee: { select: { role: true } },
} as const;

export function ofertatAccessOf(
  user: OfertatUser | null | undefined,
): OfertatAccess {
  if (!user || !user.active || user.kind === UserKind.FIELD_WORKER) {
    return 'NONE';
  }
  if (isOwner(user)) return 'PRONAR';
  if (user.stockRole === StockRole.ADMIN) return 'ADMIN';
  if (user.terreniRole === TerreniRole.INXHINIER) return 'KRYESOR';
  if (user.terreniRole === TerreniRole.INXHINIER_ASISTENT) return 'INXHINIER';
  if (user.customsFinance) return 'FINANCA';
  if (user.stockRole === StockRole.MANAGER) return 'LOGJISTIKA';
  return 'NONE';
}

const ALL: OfertatAccess[] = [
  'PRONAR',
  'ADMIN',
  'KRYESOR',
  'INXHINIER',
  'FINANCA',
  'LOGJISTIKA',
];

/** What each level may do. */
export const OFERTAT_CAPABILITIES = {
  /** Open the module (the list; values only with seeCost). */
  view: ALL,
  /** Cost, margin, profit, unit costs (rule A-12). */
  seeCost: ['PRONAR', 'ADMIN', 'KRYESOR', 'FINANCA'],
  /** The limits pages and the guard report. */
  viewLimits: ['PRONAR', 'ADMIN', 'KRYESOR', 'FINANCA'],
  /** Write an offer (INXHINIER without prices). */
  prepare: ['PRONAR', 'ADMIN', 'KRYESOR', 'INXHINIER'],
  /** Set the price and the commercial terms of an offer. */
  price: ['PRONAR', 'ADMIN', 'KRYESOR'],
  /** Create the PDF (shkalla 0 or approved). */
  createPdf: ['PRONAR', 'ADMIN', 'KRYESOR'],
  /** Decide an approval (never on one's own version, A-8). */
  decide: ['PRONAR'],
  /** Price, profit and approval limits (Kufijtë, first tab). */
  editCommercialLimits: ['PRONAR', 'ADMIN'],
  /** Technical limits, cost groups, documents, temperatures. */
  editTechnicalLimits: ['PRONAR', 'ADMIN', 'KRYESOR'],
  /** Move a check between "Kërkon miratim" and "Bllokon" (8.8). */
  editBlockingEffects: ['PRONAR', 'ADMIN'],
  /** Recipes and the catalogue (datasheets, cost prices). */
  editCatalog: ['PRONAR', 'ADMIN', 'KRYESOR'],
} as const satisfies Record<string, readonly OfertatAccess[]>;

export type OfertatCapability = keyof typeof OFERTAT_CAPABILITIES;
export type OfertatCan = Record<OfertatCapability, boolean>;

export const ofertatCan = (
  access: OfertatAccess,
  capability: OfertatCapability,
) => (OFERTAT_CAPABILITIES[capability] as readonly string[]).includes(access);

export const capabilitiesOf = (access: OfertatAccess): OfertatCan =>
  Object.fromEntries(
    (Object.keys(OFERTAT_CAPABILITIES) as OfertatCapability[]).map((c) => [
      c,
      ofertatCan(access, c),
    ]),
  ) as OfertatCan;

/** The roles table of Kufijtë ("Kush çka sheh dhe bën"), read-only. */
export const ROLE_ROWS: {
  access: OfertatAccess;
  label: string;
  seesCost: string;
  prepares: string;
  approves: string;
  changesLimits: string;
}[] = [
  {
    access: 'PRONAR',
    label: 'Pronar',
    seesCost: 'po',
    prepares: 'po',
    approves: 'po',
    changesLimits: 'po',
  },
  {
    access: 'KRYESOR',
    label: 'Inxhinier kryesor',
    seesCost: 'po',
    prepares: 'po',
    approves: 'shkalla 0',
    changesLimits: 'teknikët',
  },
  {
    access: 'INXHINIER',
    label: 'Inxhinier',
    seesCost: '–',
    prepares: 'pa çmime',
    approves: '–',
    changesLimits: '–',
  },
  {
    access: 'FINANCA',
    label: 'Financa',
    seesCost: 'po',
    prepares: '–',
    approves: '–',
    changesLimits: '–',
  },
  {
    access: 'LOGJISTIKA',
    label: 'Logjistikë',
    seesCost: '–',
    prepares: '–',
    approves: '–',
    changesLimits: '–',
  },
];

export const OFERTAT_FORBIDDEN = 'Ofertat nuk janë të hapura për ju.';
export const OFERTAT_NO_PERMISSION =
  'Nuk keni leje për këtë veprim në Ofertat.';
