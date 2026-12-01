import { useRoles } from '@/hooks';

/** Whether "Financa" in the sidebar opens its sections: every login that
 *  can open Financa. */
export const useFinanceV2Menu = () => useRoles().hasFinanceAccess;
