import { AppShell, Burger, Group, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ApiStatus, ColorSchemeToggle, UserMenu } from '@/components/common';
import { NotificationsBell } from '@/components/notifications';
import { AppSidebar } from '@/components/sidebar';
import { UndoButton } from '@/components/undo';
import { formatDate } from '@/utils';

// Same shell as DP-Admin's AdminLayout ('alt': the sidebar runs full height),
// with the sidebar turning into a drawer below the `sm` breakpoint. On an
// iPhone added to the home screen the page runs under the notch and the
// home indicator, so header, drawer and content pad by the safe areas.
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
      header={{ height: 'calc(66px + env(safe-area-inset-top))' }}
      navbar={{ width: 248, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding={0}
    >
      <AppShell.Header className='border-line bg-canvas/80 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] backdrop-blur'>
        <Group
          h='100%'
          px={{ base: 'md', sm: 'lg' }}
          justify='space-between'
          wrap='nowrap'
        >
          <Group gap='sm'>
            <Burger
              opened={opened}
              onClick={toggle}
              hiddenFrom='sm'
              aria-label='Hap menunë'
              size='sm'
            />
            <Text className='hidden text-sm text-secondary sm:block'>
              {formatDate(new Date(), 'EEEE, d MMMM yyyy')}
            </Text>
          </Group>
          <Group gap='sm' wrap='nowrap'>
            <ApiStatus />
            <ColorSchemeToggle />
            <UndoButton />
            <NotificationsBell />
            <UserMenu />
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar className='border-none pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)]'>
        <AppSidebar />
      </AppShell.Navbar>

      <AppShell.Main className='bg-canvas'>
        <div className='mx-auto max-w-[1920px] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:px-5 lg:py-6'>
          <Outlet />
        </div>
      </AppShell.Main>
    </AppShell>
  );
};

export default AdminLayout;
