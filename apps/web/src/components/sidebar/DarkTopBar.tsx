import { IconSolarPanel } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { ApiStatus, BackButton, UserMenu } from '@/components/common';
import { NotificationsBell } from '@/components/notifications';
import { GlobalSearch } from '@/components/search';
import { ROUTE_PATHS } from '@/routes/paths';

type DarkTopBarProps = {
  /** The open menu item's name ("Stoku"), while the page sets no path. */
  section?: string;
  /** Where the page is, which the page fills (PageCrumbs, TopBarSlot). */
  crumbRef: (el: HTMLDivElement | null) => void;
  /** The middle of the bar, which the page fills (TopBarCenterSlot). */
  centerRef: (el: HTMLDivElement | null) => void;
};

/**
 * The app's top bar from a tablet up (Stoku reference), on every page:
 * across the full width, the logo over the sidebar, «ACE Solar», a thin
 * line, where the page is («Projektet › Hotel, Deçan», else the menu
 * item's name) and «Kthehu»; in the middle what the page puts there (which
 * stock); on the right search, "Pa lidhje" when the server is away, the
 * bell and the person (light/dark is in the person's menu).
 */
const DarkTopBar = ({ section, crumbRef, centerRef }: DarkTopBarProps) => (
  <div className='grid h-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 pr-4 text-on-sidebar lg:pr-6'>
    <div className='flex min-w-0 items-center'>
      <Link
        to={ROUTE_PATHS.DASHBOARD}
        aria-label='ACE Solar'
        className='flex h-16 w-16 shrink-0 items-center justify-center text-on-primary no-underline transition-colors hover:bg-sidebar-hover'
      >
        <IconSolarPanel size={28} stroke={1.6} aria-hidden />
      </Link>
      {/* On a tablet the logo alone, so the rest keeps its room. */}
      <span className='ml-1 hidden shrink-0 text-[17px] leading-none text-on-primary lg:inline'>
        <span className='font-bold'>ACE</span> Solar
      </span>
      <span
        aria-hidden
        className='mx-4 hidden h-6 w-px shrink-0 bg-on-sidebar/25 lg:block'
      />
      {/* A page fills the slot (PageCrumbs); while it is empty the menu
          item's name shows. */}
      <div ref={crumbRef} className='peer ml-1 flex min-w-0 lg:ml-0' />
      {section && (
        <span className='ml-1 hidden truncate text-sm font-semibold text-on-primary peer-empty:block lg:ml-0'>
          {section}
        </span>
      )}
      <BackButton variant='navy' className='ml-3' />
    </div>
    <div ref={centerRef} className='flex justify-center' />
    <div className='flex items-center justify-end gap-2 lg:gap-3'>
      <GlobalSearch tone='navy' />
      <ApiStatus />
      <NotificationsBell tone='navy' />
      <UserMenu tone='navy' />
    </div>
  </div>
);

export default DarkTopBar;
