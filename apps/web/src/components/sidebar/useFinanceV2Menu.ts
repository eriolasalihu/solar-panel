import { useRoles } from '@/hooks';
import { useFinanceStatus } from '@/features/finance/queries';

/**
 * Whether "Financa" in the sidebar opens its own pages (the new Financa,
 * FINANCA_V2 on). With it off, the live page keeps its tabs and Financa is
 * a plain item. Asked only for logins that can open Financa.
 */
export const useFinanceV2Menu = () => {
  const { hasFinanceAccess } = useRoles();
  const { data } = useFinanceStatus(hasFinanceAccess);
  return hasFinanceAccess && data?.enabled === true;
};
