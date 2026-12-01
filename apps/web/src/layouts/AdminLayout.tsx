import { AppShell } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { AssistantWidget } from '@/components/assistant';
import { ApiStatus, UserMenu } from '@/components/common';
import { NotificationsBell } from '@/components/notifications';
import { GlobalSearch } from '@/components/search';
import {
  AppSidebar,
  BrandMark,
  MobileTabBar,
  MoreMenu,
} from '@/components/sidebar';
import { useAppBar, useRoles } from '@/hooks';
import { useSidebarStore } from '@/stores';
import { ROUTE_PATHS } from '@/routes/paths';

// The app's frame. From the `sm` breakpoint (768px): the navy sidebar
// floats on the left of the page and the top bar (search, bell, person)
// sits on the page itself. Below it, on phones: the brand, search, bell
// and person on top, and a bottom bar with the most used pages plus "Më
// shumë", which opens the rest of the menu. On an iPhone added to the home
// screen the page runs under the notch and the home indicator, so the
// bars and the content pad by the safe areas.
const AdminLayout = () => {
  // The phone's "Më shumë" screen.
  const [opened, { toggle, close }] = useDisclosure();
  const { pathname } = useLocation();
  const { isAdmin } = useRoles();
  const headerRef = useAppBar<HTMLElement>('top');
  // The sidebar can be folded to its icons (the button on its edge).
  const collapsed = useSidebarStore((s) => s.collapsed);
  // Picking a page on mobile should dismiss the menu.
  useEffect(() => {
    close();
  }, [pathname, close]);

  return (
    <AppShell
      layout='alt'
      withBorder={false}
      header={{
        height: {
          base: 'calc(72px + env(safe-area-inset-top))',
          sm: 'calc(86px + env(safe-area-inset-top))',
        },
      }}
      // 16px around the 252px sidebar (76px folded); phones use the bottom
      // bar instead.
      navbar={{
        width: collapsed ? 92 : 268,
        breakpoint: 'sm',
        collapsed: { mobile: true },
      }}
      padding={0}
      // The bottom bar's height, for whatever has to sit above it.
      className='[--tab-bar:0px] max-md:[--tab-bar:calc(68px+env(safe-area-inset-bottom))]'
    >
      <AppShell.Header
        ref={headerRef}
        className='bg-canvas/85 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] backdrop-blur'
      >
        <div className='flex h-full items-center gap-2.5 px-4 md:pl-6 md:pr-5'>
          <Link
            to={ROUTE_PATHS.DASHBOARD}
            aria-label='ACE Solar'
            className='mr-auto min-w-0 no-underline md:hidden'
          >
            <BrandMark on='canvas' admin={isAdmin} />
          </Link>
          <div className='flex min-w-0 md:mr-auto md:flex-1'>
            <GlobalSearch />
          </div>
          <ApiStatus />
          <NotificationsBell />
          <UserMenu />
        </div>
      </AppShell.Header>

      <AppShell.Navbar className='bg-transparent pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pt-[max(1rem,env(safe-area-inset-top))]'>
        <AppSidebar />
      </AppShell.Navbar>

      <AppShell.Main className='app-canvas'>
        <div className='mx-auto max-w-[1920px] pb-[calc(var(--tab-bar)+1.5rem)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-1 md:pb-16 md:pl-6 md:pr-5 md:pt-1.5'>
          <Outlet />
        </div>
        <AssistantWidget />
      </AppShell.Main>

      <MoreMenu opened={opened} onClose={close} />
      <MobileTabBar
        moreOpen={opened}
        onToggleMore={toggle}
        onNavigate={close}
      />
    </AppShell>
  );
};

export default AdminLayout;
