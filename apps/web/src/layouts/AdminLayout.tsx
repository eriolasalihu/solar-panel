import { AppShell } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { AssistantWidget } from '@/components/assistant';
import {
  ApiStatus,
  BackButton,
  cx,
  TopBarCenterSlot,
  TopBarSlot,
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
import {
  hasDarkBar,
  hidesTopBar,
  useAppBar,
  useNavSections,
  useRoles,
  useSidebar,
} from '@/hooks';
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
  // The sidebar can be folded to its icons (the button on its edge); on a
  // work page (a project, a Terreni project) it folds on its own.
  const { collapsed, close: foldSidebar } = useSidebar();
  // No top bar from a tablet up on the work pages (their own header
  // starts the page). Stoku has the dark one instead, the full width, with
  // the sidebar folded flush under it (Stoku reference).
  const noTopBar = hidesTopBar(pathname);
  const darkBar = hasDarkBar(pathname);
  // The dark bar's middle, which the page fills (which stock).
  const [centerSlot, setCenterSlot] = useState<HTMLDivElement | null>(null);
  // The left of the top bar: where the page is (PageCrumbs), else the
  // open menu item's name.
  const [crumbSlot, setCrumbSlot] = useState<HTMLDivElement | null>(null);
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
      // The dark bar runs over the sidebar; elsewhere the sidebar runs the
      // full height.
      layout={darkBar ? 'default' : 'alt'}
      withBorder={false}
      header={{
        height: {
          base: 'calc(72px + env(safe-area-inset-top))',
          // A work page (a project, a Terreni project) has no top bar from
          // a tablet up: its own header starts the page.
          sm: noTopBar ? 0 : 'calc(64px + env(safe-area-inset-top))',
        },
      }}
      // 16px around the 252px sidebar (76px folded); under the dark bar it
      // is flush (64px folded). Phones use the bottom bar instead.
      navbar={{
        width: darkBar ? (collapsed ? 64 : 252) : collapsed ? 92 : 268,
        breakpoint: 'sm',
        collapsed: { mobile: true },
      }}
      padding={0}
      // The bottom bar's height, for whatever has to sit above it.
      className='[--tab-bar:0px] max-md:[--tab-bar:calc(68px+env(safe-area-inset-bottom))]'
    >
      <AppShell.Header
        ref={headerRef}
        className={cx(
          noTopBar && 'md:!hidden',
          darkBar && 'md:!bg-sidebar',
          'bg-canvas pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]',
        )}
      >
        <div
          className={cx(
            'flex h-full items-center gap-2.5 px-4 md:pl-6 md:pr-5',
            darkBar && 'md:hidden',
          )}
        >
          {/* «Kthehu»: the page before, first on the left (on a phone ‹). */}
          <BackButton className='-ml-2 md:-ml-3' />
          <Link
            to={ROUTE_PATHS.DASHBOARD}
            aria-label='ACE Solar'
            className='mr-auto min-w-0 no-underline md:hidden'
          >
            <BrandMark on='canvas' admin={isAdmin} />
          </Link>
          {/* From a tablet up: where the page is. A page fills the slot
              (PageCrumbs); while it is empty the menu item's name shows. */}
          <div className='hidden min-w-0 flex-1 items-center md:flex'>
            <div ref={setCrumbSlot} className='peer flex min-w-0' />
            {section && !noTopBar && (
              <span className='hidden truncate px-1 text-[15px] font-semibold text-navy-fg peer-empty:block'>
                {section.label}
              </span>
            )}
          </div>
          <GlobalSearch />
          <ApiStatus />
          <NotificationsBell />
          <UserMenu />
        </div>
        {darkBar && (
          <DarkTopBar title={section?.label} centerRef={setCenterSlot} />
        )}
      </AppShell.Header>

      <AppShell.Navbar
        className={cx(
          'bg-transparent',
          darkBar
            ? 'pl-[env(safe-area-inset-left)]'
            : 'pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pt-[max(1rem,env(safe-area-inset-top))]',
        )}
      >
        <AppSidebar flush={darkBar} />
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
        <div
          className={cx(
            'mx-auto max-w-[1920px] pb-[calc(var(--tab-bar)+1.5rem)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-1 md:pb-16 md:pl-6 md:pr-5',
            noTopBar || darkBar ? 'md:pt-4' : 'md:pt-1.5',
          )}
        >
          <TopBarSlot.Provider value={crumbSlot}>
            <TopBarCenterSlot.Provider value={darkBar ? centerSlot : null}>
              <Outlet />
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
