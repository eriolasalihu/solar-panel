import { Box } from '@mantine/core';
import { Outlet, useMatch } from 'react-router-dom';
import { EngineerNav } from '@/components/engineer';
import { cx } from '@/components/common/cx';
import { ROUTE_PATHS } from '@/routes/paths';

// The engineer's workspace ("Inxhinieri") inside the admin shell. The
// screens are designed for an iPhone: one centered column, and on a phone
// a fixed bar of six buttons at the bottom, so the content keeps room
// for it (and for the home indicator) at the end. "Projektet" and
// "Terreni" (its hub only) use the full width from `lg` up, for their
// tables and split views; the nav stays a centred 720px bar there.
const EngineerLayout = () => {
  const projectsRoute = useMatch(ROUTE_PATHS.ENGINEER_PROJECTS) !== null;
  const fieldRoute = useMatch(ROUTE_PATHS.ENGINEER_FIELD) !== null;
  const wideRoute = projectsRoute || fieldRoute;
  return (
    <Box
      className={cx(
        'mx-auto w-full max-w-[720px] pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0',
        wideRoute && 'lg:max-w-none',
      )}
    >
      <Box className='mx-auto w-full max-w-[720px]'>
        <EngineerNav />
      </Box>
      <Outlet />
    </Box>
  );
};

export default EngineerLayout;
