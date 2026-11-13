import { Box } from '@mantine/core';
import { Outlet } from 'react-router-dom';

// Kalkulo and Shënime inside the admin shell: screens designed for a
// phone, one centred column. (Terreni has its own pages under /terreni.)
const EngineerLayout = () => (
  <Box className='mx-auto w-full max-w-[720px]'>
    <Outlet />
  </Box>
);

export default EngineerLayout;
