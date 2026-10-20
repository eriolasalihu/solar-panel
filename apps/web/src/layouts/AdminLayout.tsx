import { AppShell, Burger, Group } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { AssistantWidget } from '@/components/assistant';
import { ApiStatus, UserMenu } from '@/components/common';
import { NotificationsBell } from '@/components/notifications';
import { GlobalSearch } from '@/components/search';
import { AppSidebar } from '@/components/sidebar';
import { LOGISTICS_HIDDEN_PATHS } from '@/config';
import { useAppBar, useIsLogistics } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';

// Same shell as DP-Admin's AdminLayout ('alt': the sidebar runs full height),
// with the sidebar turning into a drawer below the `sm` breakpoint. On an
// iPhone added to the home screen the page runs under the notch and the
// home indicator, so header, drawer and content pad by the safe areas.
const AdminLayout = () => {
  const [opened, { toggle, close }] = useDisclosure();
  const { pathname } = useLocation();
  const headerRef = useAppBar<HTMLElement>('top');
  // A page left out of the stock manager's menu opens "Sot" instead, so
  // an old link or a typed address lands somewhere useful. One project's
  // page (/projects/7) stays open: "Sot" and the stock link to it.
  const logistics = useIsLogistics();
  const hidden =
    logistics &&
    LOGISTICS_HIDDEN_PATHS.some(
      (path) =>
        pathname === path ||
        (pathname.startsWith(`${path}/`) &&
          !(
            path === ROUTE_PATHS.PROJECTS && /^\/projects\/\d+/.test(pathname)
          )),
    );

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
      <AppShell.Header
        ref={headerRef}
        className='border-line/60 bg-canvas/70 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] backdrop-blur'
      >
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
            <GlobalSearch />
          </Group>
          <Group gap='xs' wrap='nowrap'>
            <ApiStatus />
            <NotificationsBell />
            <UserMenu />
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar className='border-none max-sm:!z-[300] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)]'>
        <AppSidebar />
      </AppShell.Navbar>

      <AppShell.Main className='app-canvas'>
        <div className='mx-auto max-w-[1920px] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:px-5 lg:py-6'>
          {hidden ? <Navigate to={ROUTE_PATHS.TODAY} replace /> : <Outlet />}
        </div>
        <AssistantWidget />
      </AppShell.Main>
    </AppShell>
  );
};

export default AdminLayout;
