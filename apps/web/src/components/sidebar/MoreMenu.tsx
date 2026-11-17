import { IconChevronRight } from '@tabler/icons-react';
import { Link, NavLink as RouterNavLink, useLocation } from 'react-router-dom';
import { cx } from '@/components/common';
import { ROUTE_PATHS } from '@/routes/paths';
import { useAuthStore } from '@/stores';
import { initials } from '@/utils';
import { isActivePath, useMobileNav } from '@/components/sidebar';

type MoreMenuProps = {
  opened: boolean;
  onClose: () => void;
};

/**
 * The phone's "Më shumë" screen: the pages of the menu that are not in
 * the bottom bar, as big rows grouped like the sidebar. It sits between
 * the top bar and the bottom bar, like a page.
 */
const MoreMenu = ({ opened, onClose }: MoreMenuProps) => {
  const { pathname } = useLocation();
  const { more } = useMobileNav();
  const user = useAuthStore((s) => s.user);
  if (!opened) return null;

  return (
    <nav
      aria-label='Më shumë'
      className='tab-fade-in fixed inset-x-0 bottom-[var(--tab-bar)] top-[var(--app-bar-top,0px)] z-[140] flex flex-col gap-4 overflow-y-auto overscroll-contain bg-canvas px-4 pb-6 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-1 md:hidden'
    >
      {user && (
        <Link
          to={ROUTE_PATHS.PROFILE}
          onClick={onClose}
          className='flex shrink-0 items-center gap-4 rounded-card bg-sidebar p-[18px] text-on-sidebar no-underline'
        >
          <span
            aria-hidden
            className='flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sidebar-tile text-base font-bold text-on-primary'
          >
            {initials(user.fullName)}
          </span>
          <span className='min-w-0 flex-1'>
            <span className='block truncate text-title text-on-primary'>
              {user.fullName}
            </span>
            <span className='block truncate text-sub text-on-sidebar'>
              {user.employee?.role ?? user.email}
            </span>
          </span>
          <IconChevronRight size={20} aria-hidden className='shrink-0' />
        </Link>
      )}

      {more.map((section) => (
        <section
          key={section.title}
          className='shrink-0 rounded-card bg-surface px-[18px] pb-1.5 pt-[18px] shadow-card dark:ring-1 dark:ring-line'
        >
          <h2 className='m-0 pb-1 text-label uppercase tracking-label text-tertiary'>
            {section.title}
          </h2>
          <ul className='m-0 list-none divide-y divide-line p-0'>
            {section.items.map(({ label, path, icon: Icon }) => {
              const on = isActivePath(pathname, path);
              return (
                <li key={path}>
                  <RouterNavLink
                    to={path}
                    onClick={onClose}
                    aria-current={on ? 'page' : undefined}
                    className='flex min-h-[68px] items-center gap-3.5 py-3 no-underline'
                  >
                    <span
                      aria-hidden
                      className={cx(
                        'flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-primary-fg',
                        on ? 'bg-primary-soft' : 'bg-surface-muted',
                      )}
                    >
                      <Icon size={22} stroke={1.8} />
                    </span>
                    <span className='min-w-0 flex-1 truncate text-base font-bold text-primary-fg'>
                      {label}
                    </span>
                    <IconChevronRight
                      size={20}
                      aria-hidden
                      className='shrink-0 text-tertiary'
                    />
                  </RouterNavLink>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
};

export default MoreMenu;
