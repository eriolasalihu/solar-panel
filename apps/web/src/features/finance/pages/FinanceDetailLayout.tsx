import { Outlet } from 'react-router-dom';
import { useFinanceStatus } from '../queries';
import { FinanceShell } from './FinanceV2Page';

/**
 * Financa v2 detail pages sit in the same frame as the sections; their
 * section stays marked in the menu (the sidebar, or the phone's «Financa»
 * in the bottom bar). With the flag off the pages send themselves back to
 * /finance.
 */
const FinanceDetailLayout = () => {
  const { data: status } = useFinanceStatus();
  if (!status?.enabled) return <Outlet />;
  return (
    <FinanceShell>
      <Outlet />
    </FinanceShell>
  );
};

export default FinanceDetailLayout;
