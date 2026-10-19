import { Box } from '@mantine/core';
import { Outlet, useMatch } from 'react-router-dom';
import { cx } from '@/components/common/cx';
import { ROUTE_PATHS } from '@/routes/paths';

// Kalkulo, Terreni and Shënime inside the admin shell. The screens are
// designed for a phone: one centred column. The Terreni hub and a field
// project (phases beside the phase) use the full width from `lg` up.
const EngineerLayout = () => {
  const hub = useMatch(ROUTE_PATHS.ENGINEER_FIELD) !== null;
  const project = useMatch(ROUTE_PATHS.ENGINEER_FIELD_PROJECT);
  const wide = hub || /^\d+$/.test(project?.params.projectId ?? '');
  return (
    <Box
      className={cx('mx-auto w-full max-w-[720px]', wide && 'lg:max-w-none')}
    >
      <Outlet />
    </Box>
  );
};

export default EngineerLayout;
