import { PageCrumbs } from '@/components/common';
import { ROUTE_PATHS } from '@/routes/paths';
import { useRoles } from '@/hooks';

/**
 * "Struktura e kompanisë › Agon Krasniqi" in the app's top bar, as on the
 * board. Logins that cannot open Struktura (stock manager, Financa only)
 * get the name without the link.
 */
export const ProfileCrumbs = ({ name }: { name: string }) => {
  const { isLogistics, isFinanceOnly } = useRoles();
  return (
    <PageCrumbs
      items={[
        {
          label: 'Struktura e kompanisë',
          to: isLogistics || isFinanceOnly ? undefined : ROUTE_PATHS.COMPANY,
        },
        { label: name },
      ]}
    />
  );
};
