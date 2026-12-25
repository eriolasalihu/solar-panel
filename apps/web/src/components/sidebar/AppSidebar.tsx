import { ActionIcon, Box, NavLink, Text, Tooltip } from '@mantine/core';
import {
  IconChevronLeft,
  IconChevronRight,
  type Icon,
} from '@tabler/icons-react';
import { Fragment } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cx } from '@/components/common';
import {
  FINANCE_SECTIONS,
  financeSectionOf,
  financeSectionPath,
} from '@/features/finance/nav';
import { useNavSections, useRoles, useSidebar } from '@/hooks';
import {
  BrandMark,
  FinanceMenu,
  isActivePath,
  useFinanceV2Menu,
} from '@/components/sidebar';
import { ROUTE_PATHS } from '@/routes/paths';

type Item = { label: string; to: string; icon: Icon; active: boolean };

/** One menu item, full or folded to its icon (the name on hover). */
const SidebarItem = ({
  item: { label, to, icon: ItemIcon, active },
  collapsed,
}: {
  item: Item;
  collapsed: boolean;
}) =>
  collapsed ? (
    <Tooltip label={label} position='right' withArrow>
      <NavLink
        component={Link}
        to={to}
        aria-label={label}
        active={active}
        leftSection={<ItemIcon size={20} stroke={1.8} />}
        classNames={{
          root: 'h-11 w-11 justify-center rounded-xl p-0 text-on-sidebar transition-colors hover:bg-sidebar-hover hover:text-on-primary data-[active]:!bg-sidebar-active data-[active]:!text-on-primary',
          section: 'm-0',
          body: 'hidden',
        }}
      />
    </Tooltip>
  ) : (
    <NavLink
      component={Link}
      to={to}
      label={label}
      active={active}
      aria-current={active ? 'page' : undefined}
      leftSection={<ItemIcon size={20} stroke={1.8} />}
      classNames={{
        root: 'h-11 rounded-xl px-3.5 text-on-sidebar transition-colors hover:bg-sidebar-hover hover:text-on-primary data-[active]:!bg-sidebar-active data-[active]:!text-on-primary',
        section: 'me-3',
        label: 'text-[14.5px] font-medium [[data-active]_&]:font-semibold',
      }}
    />
  );

/**
 * The admin navigation: a navy panel that floats on the page with round
 * corners. Folded, a click anywhere on it opens it. Its colours are the `sidebar` tokens, which have their own
 * values in the dark scheme. The button on its edge folds it to its icons
 * (each with its name on hover, the sections apart by a thin line) and
 * back; the choice is remembered.
 *
 * Financa: for a Financa-only login (Erza), whose
 * daily work it is, its pages are a section of their own, "Financa", at
 * the top. For everyone else "Financa" opens its pages under it.
 *
 * `flush`: under the dark top bar (Stoku), square against the page's left
 * edge, without the logo (the bar carries it).
 */
const AppSidebar = ({ flush = false }: { flush?: boolean }) => {
  const { pathname, search } = useLocation();
  // The stock manager's menu is shorter (useNavSections).
  const navSections = useNavSections();
  const { isAdmin, isFinanceOnly } = useRoles();
  const financeMenu = useFinanceV2Menu();
  // Folds on its own on a work page (useSidebar).
  const { collapsed, toggle } = useSidebar();

  const financeSection = isFinanceOnly && financeMenu;
  const inFinance = isActivePath(pathname, ROUTE_PATHS.FINANCE);
  const currentFinance = inFinance ? financeSectionOf(pathname, search) : null;

  const sections: { title: string; items: Item[] }[] = [
    ...(financeSection
      ? [
          {
            title: 'Financa',
            items: FINANCE_SECTIONS.map((t) => ({
              label: t.label,
              to: financeSectionPath(t.value),
              icon: t.icon,
              active: currentFinance === t.value,
            })),
          },
        ]
      : []),
    ...navSections
      .map((section) => ({
        title: section.title,
        items: section.items
          .filter((i) => !(financeSection && i.path === ROUTE_PATHS.FINANCE))
          .map((i) => ({
            label: i.label,
            to: i.path,
            icon: i.icon,
            active: isActivePath(pathname, i.path),
          })),
      }))
      .filter((section) => section.items.length > 0),
  ];

  return (
    // Folded: a click anywhere on the panel opens it (an icon also goes
    // to its page).
    <Box
      onClick={collapsed ? toggle : undefined}
      className={cx(
        'relative flex h-full flex-col bg-sidebar text-on-sidebar',
        flush ? 'py-3' : 'rounded-[24px] py-[22px]',
        collapsed ? 'cursor-pointer px-2' : 'px-3.5',
      )}
    >
      {/* Only admins carry the tag; everyone else just sees the logo. */}
      {!flush && (
        <BrandMark
          on='sidebar'
          admin={isAdmin}
          iconOnly={collapsed}
          className={cx(
            'pb-3.5 pt-0.5',
            collapsed ? 'justify-center' : 'px-2.5',
          )}
        />
      )}

      <Tooltip
        label={collapsed ? 'Hape menunë' : 'Mbylle menunë'}
        position='right'
        withArrow
      >
        <ActionIcon
          onClick={(e) => {
            // The panel's own click would open it a second time.
            e.stopPropagation();
            toggle();
          }}
          aria-label={collapsed ? 'Hape menunë' : 'Mbylle menunë'}
          aria-expanded={!collapsed}
          radius='xl'
          size={28}
          variant='default'
          // On a phone the panel is off screen: its edge button would peek in.
          className={cx(
            'absolute -right-3.5 z-10 shadow-card max-md:!hidden',
            flush ? 'top-5' : 'top-[74px]',
          )}
        >
          {collapsed ? (
            <IconChevronRight size={16} stroke={2} />
          ) : (
            <IconChevronLeft size={16} stroke={2} />
          )}
        </ActionIcon>
      </Tooltip>

      <Box
        component='nav'
        className='-mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
      >
        {sections.map((section, s) => (
          <Box key={section.title}>
            {collapsed ? (
              s > 0 && (
                <Box
                  aria-hidden
                  className='mx-auto my-3 h-px w-8 bg-sidebar-hover'
                />
              )
            ) : (
              <Text className='px-3.5 pb-1.5 pt-[18px] text-label uppercase tracking-label text-sidebar-muted'>
                {section.title}
              </Text>
            )}
            <Box
              className={cx(
                'flex flex-col gap-0.5',
                collapsed && 'items-center',
                collapsed && s === 0 && 'mt-2',
              )}
            >
              {section.items.map((item) => (
                <Fragment key={item.to}>
                  {item.to === ROUTE_PATHS.FINANCE && financeMenu ? (
                    <FinanceMenu
                      label={item.label}
                      icon={item.icon}
                      collapsed={collapsed}
                    />
                  ) : (
                    <SidebarItem item={item} collapsed={collapsed} />
                  )}
                </Fragment>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default AppSidebar;
