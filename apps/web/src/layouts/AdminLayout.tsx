import { AppShell } from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { AssistantWidget } from '@/components/assistant';
import {
  ApiStatus,
  BackButton,
  TopBarCenterSlot,
  TopBarSlot,
  TopBarTitle,
  UserMenu,
} from '@/components/common';
import { NotificationsBell } from '@/components/notifications';
import { GlobalSearch } from '@/components/search';
import {
  AppSidebar,
  BrandMark,
  DarkTopBar,
  isActivePath,
  MobileTabBar,
  MoreMenu,
} from '@/components/sidebar';
import { useAppBar, useNavSections, useRoles, useSidebar } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';

// The app's frame. From the `sm` breakpoint (768px): a dark top bar the
// full width (the logo, where the page is, «Kthehu», what the page puts in
// its middle, then search, light/dark, the bell and the person), with the
// navy sidebar flush under it. Below it, on phones: the brand, search,
// bell and person on a light bar, and a bottom bar with the most used
// pages plus "Më shumë", which opens the rest of the menu. On an iPhone
// added to the home screen the page runs under the notch and the home
// indicator, so the bars and the content pad by the safe areas.
const AdminLayout = () => {
  // The phone's "Më shumë" screen.
  const [opened, { toggle, close }] = useDisclosure();
  const { pathname } = useLocation();
  const { isAdmin } = useRoles();
  const headerRef = useAppBar<HTMLElement>('top');
  // Read at once (not after the first paint), so a laptop never shows the
  // phone's bar for a moment. One bar at a time: search's ⌘K and the
  // person's menu exist once.
  const wide = useMediaQuery('(min-width: 48em)', true, {
    getInitialValueInEffect: false,
  });
  // The sidebar can be folded to its icons (the button at its top); on a
  // work page (a project, a Terreni project) and Stoku it folds on its own.
  const { collapsed, close: foldSidebar } = useSidebar();
  // The dark bar's left: where the page is (PageCrumbs), else the open
  // menu item's name; its middle: what the page puts there (which stock).
  const [crumbSlot, setCrumbSlot] = useState<HTMLDivElement | null>(null);
  const [centerSlot, setCenterSlot] = useState<HTMLDivElement | null>(null);
  const navSections = useNavSections();
  const section = navSections
    .flatMap((s) => s.items)
    .filter((i) => isActivePath(pathname, i.path))
    .sort((a, b) => b.path.length - a.path.length)[0];
  // Picking a page on mobile should dismiss the menu.
  useEffect(() => {
    close();
  }, [pathname, close]);

  return (
    <AppShell
      // The bar runs over the sidebar, which starts under it.
      layout='default'
      withBorder={false}
      header={{
        height: {
          base: 'calc(72px + env(safe-area-inset-top))',
          sm: 'calc(64px + env(safe-area-inset-top))',
        },
      }}
      // Flush under the bar: 252px open, 64px folded to its icons. Phones
      // use the bottom bar instead.
      navbar={{
        width: collapsed ? 64 : 252,
        breakpoint: 'sm',
        collapsed: { mobile: true },
      }}
      padding={0}
      // The bottom bar's height, for whatever has to sit above it.
      className='[--tab-bar:0px] max-md:[--tab-bar:calc(68px+env(safe-area-inset-bottom))]'
    >
      <AppShell.Header
        ref={headerRef}
        className='bg-canvas pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] md:bg-sidebar'
      >
        {wide ? (
          <DarkTopBar
            section={section?.label}
            crumbRef={setCrumbSlot}
            centerRef={setCenterSlot}
          />
        ) : (
          <div className='flex h-full items-center gap-2.5 px-4'>
            {/* «Kthehu»: the page before, first on the left (‹). */}
            <BackButton className='-ml-2' />
            <Link
              to={ROUTE_PATHS.DASHBOARD}
              aria-label='ACE Solar'
              className='mr-auto min-w-0 no-underline'
            >
              <BrandMark on='canvas' admin={isAdmin} />
            </Link>
            <GlobalSearch />
            <ApiStatus />
            <NotificationsBell />
            <UserMenu />
          </div>
        )}
      </AppShell.Header>

      <AppShell.Navbar className='bg-transparent pl-[env(safe-area-inset-left)]'>
        <AppSidebar />
      </AppShell.Navbar>

      <AppShell.Main
        className='app-canvas'
        // A tap anywhere on the page folds an open sidebar (from a tablet
        // up; phones have no sidebar). Only taps on the page itself: a
        // dialog opened from it is elsewhere in the document.
        onPointerDown={(e) => {
          if (
            !collapsed &&
            e.currentTarget.contains(e.target as Node) &&
            window.matchMedia('(min-width: 48em)').matches
          ) {
            foldSidebar();
          }
        }}
      >
        <div className='mx-auto max-w-[1920px] pb-[calc(var(--tab-bar)+1.5rem)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-1 md:pb-16 md:pl-6 md:pr-5 md:pt-4'>
          <TopBarSlot.Provider value={crumbSlot}>
            <TopBarCenterSlot.Provider value={centerSlot}>
              {/* The name the bar shows, so a page title doesn't repeat it. */}
              <TopBarTitle.Provider
                value={wide ? (section?.label ?? null) : null}
              >
                <Outlet />
              </TopBarTitle.Provider>
            </TopBarCenterSlot.Provider>
          </TopBarSlot.Provider>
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
