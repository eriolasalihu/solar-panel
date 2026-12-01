import { IconDots } from '@tabler/icons-react';
import { NavLink as RouterNavLink, useLocation } from 'react-router-dom';
import { cx } from '@/components/common';
import { ROUTE_PATHS } from '@/routes/paths';
import { isActivePath, useMobileNav } from './mobileTabs';
import MobileFinanceTab from './MobileFinanceTab';
import { useFinanceV2Menu } from './useFinanceV2Menu';

type MobileTabBarProps = {
  /** The "Më shumë" screen is showing. */
  moreOpen: boolean;
  onToggleMore: () => void;
  /** A tab was tapped (closes "Më shumë" even when the page stays the same). */
  onNavigate: () => void;
};

const TAB_CLASS =
  'flex h-full w-full flex-col items-center justify-center gap-1 px-1 text-xs font-medium text-sidebar-muted transition-colors';
const TAB_ON_CLASS = '!font-bold !text-on-primary';

/**
 * The phone's bottom bar: the most used pages one tap away, and "Më
 * shumë" for the rest of the menu. Financa opens its pages above the bar. Hidden from the width where the
 * sidebar shows.
 */
const MobileTabBar = ({
  moreOpen,
  onToggleMore,
  onNavigate,
}: MobileTabBarProps) => {
  const { pathname } = useLocation();
  const { tabs } = useMobileNav();
  const financeMenu = useFinanceV2Menu();

  return (
    <nav
      aria-label='Menuja'
      className='fixed inset-x-0 bottom-0 z-[150] rounded-t-[28px] bg-sidebar pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] md:hidden'
    >
      <ul className='m-0 flex h-[68px] list-none items-stretch px-2'>
        {tabs.map(({ label, path, icon: Icon }) => {
          if (path === ROUTE_PATHS.FINANCE && financeMenu) {
            return (
              <li key={path} className='min-w-0 flex-1'>
                <MobileFinanceTab
                  label={label}
                  icon={Icon}
                  moreOpen={moreOpen}
                  onNavigate={onNavigate}
                  className={TAB_CLASS}
                  onClassName={TAB_ON_CLASS}
                />
              </li>
            );
          }
          const on = !moreOpen && isActivePath(pathname, path);
          return (
            <li key={path} className='min-w-0 flex-1'>
              <RouterNavLink
                to={path}
                onClick={onNavigate}
                aria-current={on ? 'page' : undefined}
                className={cx(TAB_CLASS, on && TAB_ON_CLASS)}
              >
                <Icon
                  size={24}
                  stroke={1.8}
                  aria-hidden
                  className={cx(on && 'text-on-sidebar')}
                />
                <span className='max-w-full truncate'>{label}</span>
              </RouterNavLink>
            </li>
          );
        })}
        <li className='min-w-0 flex-1'>
          <button
            type='button'
            onClick={onToggleMore}
            aria-expanded={moreOpen}
            className={cx(TAB_CLASS, moreOpen && TAB_ON_CLASS)}
          >
            <IconDots
              size={24}
              stroke={1.8}
              aria-hidden
              className={cx(moreOpen && 'text-on-sidebar')}
            />
            <span className='max-w-full truncate'>Më shumë</span>
          </button>
        </li>
      </ul>
    </nav>
  );
};

export default MobileTabBar;
