import { useStockPermissions } from '@/hooks';
import { useAuthStore } from '@/stores';
import {
  type CustomsPerson,
  type CustomsRelease,
  isTurnOf,
  mayCancel,
  type Requester,
  seesAmounts,
} from '@/components/stock/customs/model';

/**
 * "Financa" has no role of its own yet (round 2): for now it is read from
 * the person's title in the company structure.
 */
const FINANCE_TITLE = /financ|kontabil/i;

export interface CustomsAccess {
  /** The logged-in person, as a release names them. */
  me: Requester;
  /** Amounts in € are for Admin and Financa only. */
  seesAmounts: boolean;
  canRequest: boolean;
  /** It is this person's turn on the release's current step. */
  isMyTurn: (release: CustomsRelease) => boolean;
  /** The one who asked, or an admin, until the goods leave customs. */
  mayCancel: (release: CustomsRelease) => boolean;
}

/** Who sees and does what on the customs screens (model/customsAccess.ts). */
export function useCustomsAccess(): CustomsAccess {
  const user = useAuthStore((s) => s.user);
  const { isAdmin, canManage, canRequest, userId } = useStockPermissions();
  const person: CustomsPerson = {
    id: userId ?? null,
    name: (user?.fullName ?? '').split(' ')[0] ?? '',
    isAdmin,
    managesStock: canManage,
    isFinance:
      user?.customsFinance === true ||
      FINANCE_TITLE.test(user?.employee?.role ?? ''),
  };
  return {
    me: {
      id: person.id,
      name: person.name,
      managesStock: canManage && !isAdmin,
    },
    seesAmounts: seesAmounts(person),
    canRequest,
    isMyTurn: (release) => isTurnOf(person, release),
    mayCancel: (release) => mayCancel(person, release),
  };
}
