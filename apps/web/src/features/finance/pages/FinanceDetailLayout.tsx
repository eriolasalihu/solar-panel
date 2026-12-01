import { Box } from '@mantine/core';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useFinanceStatus } from '../queries';
import { financeSectionOf, financeSectionPath } from '../nav';
import { FinanceShell } from './FinanceV2Page';

/**
 * Financa v2 detail pages sit in the same frame as the sections: their
 * section stays marked in the menu (the sidebar, or the phone's row).
 * Picking a section goes back to /finance on it. With the flag off the
 * pages send themselves back to /finance, so the menu is not shown.
 */
const FinanceDetailLayout = () => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { data: status } = useFinanceStatus();
  const current = financeSectionOf(pathname, search);

  if (!status?.enabled) return <Outlet />;
  return (
    <FinanceShell
      current={current}
      onOpen={(v) => void navigate(financeSectionPath(v))}
    >
      <Box>
        <Outlet />
      </Box>
    </FinanceShell>
  );
};

export default FinanceDetailLayout;
