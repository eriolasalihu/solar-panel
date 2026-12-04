import { StockRole, TerreniRole, UserKind } from '@prisma/client';
import { isOwner, RoleUser } from '../../common/company-roles';

// Who does what in Transporti (blueprint §8), read fresh from the database
// on every request (TransportiGuard), never from the token. The ONE place
// for it: the API checks and the flags the page gets (`can`) both read this.
//
//   plan, load      Besi (stockRole MANAGER), stockRole ADMIN, the owners
//   ask, site       the above, the engineers (terreniRole INXHINIER or
//                   INXHINIER_ASISTENT) and whoever may ask the stock
//                   (stockRole REQUESTER)
//   receive         a trip's receivers (the request's and the site's, and
//                   its backup), its requesters, the engineers, and the
//                   planners (TransportiService.canReceive)
//   view            every active office login
//   receiveOwn      a field reporter (FIELD_WORKER, phone + PIN): only the
//                   trips to a site where he is the receiver, no prices
//   seeCost         the planners and Erza (customsFinance): prices, the
//                   budget, the extras ("Agoni sees quantities, not prices")

export interface TransportiUser extends RoleUser {
  id: number;
  fullName: string;
  kind: UserKind;
  active: boolean;
  terreniRole: TerreniRole;
  customsFinance: boolean;
}

export const transportiUserSelect = {
  id: true,
  fullName: true,
  kind: true,
  active: true,
  stockRole: true,
  terreniRole: true,
  customsFinance: true,
  employee: { select: { role: true } },
} as const;

export interface TransportiCan {
  view: boolean;
  ask: boolean;
  plan: boolean;
  load: boolean;
  editSite: boolean;
  editPacking: boolean;
  /** Prices, the budget and the extras (blueprint §8). */
  seeCost: boolean;
  /** A field reporter: receives for the own site only (blueprint §8). */
  receiveOwn: boolean;
}

const isEngineer = (u: TransportiUser) =>
  u.terreniRole === TerreniRole.INXHINIER ||
  u.terreniRole === TerreniRole.INXHINIER_ASISTENT;

/** Besi, an admin or an owner: plans the trucks and confirms the loading. */
export const isPlanner = (u: TransportiUser) =>
  u.stockRole === StockRole.MANAGER ||
  u.stockRole === StockRole.ADMIN ||
  isOwner(u);

export function transportiCan(
  user: TransportiUser | null | undefined,
): TransportiCan {
  const view = !!user && user.active && user.kind !== UserKind.FIELD_WORKER;
  if (!user || !view) {
    return {
      view: false,
      ask: false,
      plan: false,
      load: false,
      editSite: false,
      editPacking: false,
      seeCost: false,
      receiveOwn: !!user && user.active && user.kind === UserKind.FIELD_WORKER,
    };
  }
  const planner = isPlanner(user);
  const ask =
    planner || isEngineer(user) || user.stockRole === StockRole.REQUESTER;
  return {
    view,
    ask,
    plan: planner,
    load: planner,
    editSite: ask,
    // The packing list is catalogue data: who plans, and the engineers.
    editPacking: planner || isEngineer(user),
    seeCost: planner || user.customsFinance,
    receiveOwn: false,
  };
}

/** May receive at the truck, besides the trip's own receivers. */
export const receivesAny = (u: TransportiUser) => isPlanner(u) || isEngineer(u);

export const TRANSPORTI_FORBIDDEN = 'Nuk keni leje për këtë veprim.';
