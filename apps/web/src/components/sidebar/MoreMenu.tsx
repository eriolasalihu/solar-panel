import { Collapse, UnstyledButton } from '@mantine/core';
import { IconChevronRight, IconId, type Icon } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, NavLink as RouterNavLink, useLocation } from 'react-router-dom';
import { cx } from '@/components/common';
import {
  FINANCE_GROUPS,
  financeSectionOf,
  financeSectionPath,
} from '@/features/finance/nav';
import { useEmployeeProfileMe } from '@/features/employee-profile/queries';
import { profilePath } from '@/features/employee-profile/routes';
import { ROUTE_PATHS } from '@/routes/paths';
import { useAuthStore } from '@/stores';
import { initials } from '@/utils';
import { isActivePath, useMobileNav } from './mobileTabs';
import { useFinanceV2Menu } from './useFinanceV2Menu';

type MoreMenuProps = {
  opened: boolean;
  onClose: () => void;
};

const ROW_CLASS = 'flex min-h-[68px] items-center gap-3.5 py-3 no-underline';

const RowIcon = ({ icon: Icon, on }: { icon: Icon; on: boolean }) => (
  <span
    aria-hidden
    className={cx(
      'flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-primary-fg',
      on ? 'bg-primary-soft' : 'bg-surface-muted',
    )}
  >
    <Icon size={22} stroke={1.8} />
  </span>
);

/**
 * "Financa" on the "Më shumë" screen: the row opens its pages under it
 * (open from the start while you are in Financa), grouped like the
 * sidebar, with the open page marked.
 */
const FinanceRow = ({
  label,
  icon,
  onClose,
}: {
  label: string;
  icon: Icon;
  onClose: () => void;
}) => {
  const { pathname, search } = useLocation();
  const inFinance = isActivePath(pathname, ROUTE_PATHS.FINANCE);
  const [open, setOpen] = useState(inFinance);
  const current = inFinance ? financeSectionOf(pathname, search) : null;

  return (
    <>
      <UnstyledButton
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cx(ROW_CLASS, 'w-full')}
      >
        <RowIcon icon={icon} on={inFinance} />
        <span className='min-w-0 flex-1 truncate text-base font-bold text-primary-fg'>
          {label}
        </span>
        <IconChevronRight
          size={20}
          aria-hidden
          className={cx(
            'shrink-0 text-tertiary transition-transform',
            open && 'rotate-90',
          )}
        />
      </UnstyledButton>
      <Collapse in={open}>
        <ul
          aria-label={label}
          className='mb-3 ml-[21px] list-none border-l-2 border-line p-0 pl-4'
        >
          {FINANCE_GROUPS.map((g, i) => (
            <li key={g.label} className={cx(i > 0 && 'mt-1.5')}>
              <ul className='m-0 list-none p-0'>
                {g.items.map((t) => {
                  const active = current === t.value;
                  return (
                    <li key={t.value}>
                      <Link
                        to={financeSectionPath(t.value)}
                        onClick={onClose}
                        aria-current={active ? 'page' : undefined}
                        className={cx(
                          'flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] no-underline',
                          active
                            ? 'bg-primary-soft font-semibold text-primary-fg'
                            : 'font-medium text-default',
                        )}
                      >
                        <t.icon
                          size={18}
                          aria-hidden
                          className={cx(
                            'shrink-0',
                            active ? 'text-primary-fg' : 'text-tertiary',
                          )}
                        />
                        <span className='truncate'>{t.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </Collapse>
    </>
  );
};

/**
 * The phone's "Më shumë" screen: the pages of the menu that are not in
 * the bottom bar, as big rows grouped like the sidebar. It sits between
 * the top bar and the bottom bar, like a page. Financa opens its pages
 * under its row.
 */
const MoreMenu = ({ opened, onClose }: MoreMenuProps) => {
  const { pathname } = useLocation();
  const { more } = useMobileNav();
  const financeMenu = useFinanceV2Menu();
  const user = useAuthStore((s) => s.user);
  // Profili im (profile spec 4.1): the own employee profile, where the
  // phone asks for leave ("Kërko pushim", "Jam i sëmurë").
  const { me } = useEmployeeProfileMe(Boolean(user));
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
      {me.enabled && me.employeeId && (
        <Link
          to={profilePath(me.employeeId)}
          onClick={onClose}
          className='flex shrink-0 items-center gap-4 rounded-card bg-surface px-[18px] py-4 text-default no-underline shadow-card dark:ring-1 dark:ring-line'
        >
          <IconId size={22} aria-hidden className='shrink-0 text-primary' />
          <span className='min-w-0 flex-1'>
            <span className='block font-semibold'>Profili im</span>
            <span className='block text-sm text-secondary'>
              Pushimet, kontrata, dokumentet · Kërko pushim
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
              if (path === ROUTE_PATHS.FINANCE && financeMenu) {
                return (
                  <li key={path}>
                    <FinanceRow label={label} icon={Icon} onClose={onClose} />
                  </li>
                );
              }
              const on = isActivePath(pathname, path);
              return (
                <li key={path}>
                  <RouterNavLink
                    to={path}
                    onClick={onClose}
                    aria-current={on ? 'page' : undefined}
                    className={ROW_CLASS}
                  >
                    <RowIcon icon={Icon} on={on} />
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
