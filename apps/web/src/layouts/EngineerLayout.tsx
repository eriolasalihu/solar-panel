import { Box } from '@mantine/core';
import { Outlet } from 'react-router-dom';
import { EngineerNav } from '@/components/engineer';

// The engineer's workspace ("Inxhinieri") inside the admin shell. The
// screens are designed for an iPhone: one centered column, and on a phone
// a fixed bar of five buttons at the bottom, so the content keeps room
// for it (and for the home indicator) at the end.
const EngineerLayout = () => (
  <Box className='mx-auto w-full max-w-[720px] pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0'>
    <EngineerNav />
    <Outlet />
  </Box>
);

export default EngineerLayout;
