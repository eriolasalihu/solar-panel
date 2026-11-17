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
    // Financa is a role set on "Përdoruesit" (User.customsFinance).
    isFinance: user?.customsFinance === true,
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
