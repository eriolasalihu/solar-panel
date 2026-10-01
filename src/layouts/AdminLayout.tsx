import { AppShell, Burger, Group, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { format } from 'date-fns';
import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ApiStatus } from '@/components/common';
import { AppSidebar } from '@/components/sidebar';

// Same shell as DP-Admin's AdminLayout ('alt': the sidebar runs full height),
// with the sidebar turning into a drawer below the `sm` breakpoint.
const AdminLayout = () => {
  const [opened, { toggle, close }] = useDisclosure();
  const { pathname } = useLocation();

  // Picking a page on mobile should dismiss the drawer.
  useEffect(() => {
    close();
  }, [pathname, close]);

  return (
    <AppShell
      layout='alt'
      header={{ height: 66 }}
      navbar={{ width: 248, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding={0}
    >
      <AppShell.Header className='border-slate-200/70 bg-bodyBg/80 backdrop-blur'>
        <Group h='100%' px='lg' justify='space-between'>
          <Group gap='sm'>
            <Burger
              opened={opened}
              onClick={toggle}
              hiddenFrom='sm'
              size='sm'
            />
            <Text className='text-sm text-secondary'>
              {format(new Date(), 'EEEE, d MMMM yyyy')}
            </Text>
          </Group>
          <ApiStatus />
        </Group>
      </AppShell.Header>

      <AppShell.Navbar className='border-none'>
        <AppSidebar />
      </AppShell.Navbar>

      <AppShell.Main className='bg-bodyBg'>
        <div className='mx-auto max-w-[1440px] p-4 lg:p-8'>
          <Outlet />
        </div>
      </AppShell.Main>
    </AppShell>
  );
};

export default AdminLayout;
