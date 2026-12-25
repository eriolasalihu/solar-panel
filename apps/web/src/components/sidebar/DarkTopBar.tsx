import { IconSolarPanel } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { BackButton, ThemeSwitch, UserMenu } from '@/components/common';
import { NotificationsBell } from '@/components/notifications';
import { ROUTE_PATHS } from '@/routes/paths';

type DarkTopBarProps = {
  /** Where the page is: the open menu item's name ("Stoku"). */
  title?: string;
  /** The middle of the bar, which the page fills (TopBarCenterSlot). */
  centerRef: (el: HTMLDivElement | null) => void;
};

/**
 * The dark top bar from a tablet up (Stoku reference): across the full
 * width, the logo over the folded sidebar, «ACE Solar», a thin line and
 * where the page is, then «Kthehu»; in the middle what the page puts there
 * (which stock); on the right light/dark, the bell and the person.
 */
const DarkTopBar = ({ title, centerRef }: DarkTopBarProps) => (
  <div className='hidden h-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 pr-4 text-on-sidebar md:grid lg:pr-6'>
    <div className='flex min-w-0 items-center'>
      <Link
        to={ROUTE_PATHS.DASHBOARD}
        aria-label='ACE Solar'
        className='flex h-16 w-16 shrink-0 items-center justify-center text-on-primary no-underline transition-colors hover:bg-sidebar-hover'
      >
        <IconSolarPanel size={28} stroke={1.6} aria-hidden />
      </Link>
      {/* On a tablet the logo alone, so which stock keeps the middle. */}
      <span className='ml-1 hidden shrink-0 text-[17px] leading-none text-on-primary lg:inline'>
        <span className='font-bold'>ACE</span> Solar
      </span>
      {title && (
        <>
          <span
            aria-hidden
            className='mx-4 hidden h-6 w-px shrink-0 bg-on-sidebar/25 lg:block'
          />
          <span className='ml-1 truncate text-sm font-semibold text-on-primary lg:ml-0'>
            {title}
          </span>
        </>
      )}
      <BackButton variant='navy' className='ml-3' />
    </div>
    <div ref={centerRef} className='flex justify-center' />
    <div className='flex items-center justify-end gap-2 lg:gap-3'>
      <ThemeSwitch />
      <NotificationsBell tone='navy' />
      <UserMenu tone='navy' />
    </div>
  </div>
);

export default DarkTopBar;
