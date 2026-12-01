import { Box, Collapse, Menu, UnstyledButton } from '@mantine/core';
import { IconChevronRight, type Icon } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cx } from '@/components/common';
import {
  FINANCE_GROUPS,
  financeSectionOf,
  financeSectionPath,
} from '@/features/finance/nav';
import { ROUTE_PATHS } from '@/routes/paths';
import { isActivePath } from './mobileTabs';

/**
 * "Financa" in the sidebar with its pages under it, like any menu item
 * with sub-items: a chevron opens and closes the list (open while you are
 * in Financa). From another page, the row takes you to Financa. The pages
 * hang off a thin line, the three groups (daily work, registers, checks)
 * apart by a little space; only the open page is marked. In the folded
 * sidebar the icon opens the same pages as a small list beside it.
 */
const FinanceMenu = ({
  label,
  icon: Icon,
  collapsed = false,
}: {
  label: string;
  icon: Icon;
  collapsed?: boolean;
}) => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const inFinance = isActivePath(pathname, ROUTE_PATHS.FINANCE);
  const [open, setOpen] = useState(inFinance);
  // Arriving in Financa opens the list.
  useEffect(() => {
    if (inFinance) setOpen(true);
  }, [inFinance]);
  const current = inFinance ? financeSectionOf(pathname, search) : null;

  const onRow = () => {
    if (inFinance) setOpen((v) => !v);
    else void navigate(ROUTE_PATHS.FINANCE);
  };

  if (collapsed) {
    return (
      <Menu
        trigger='click-hover'
        position='right-start'
        offset={12}
        withArrow
        openDelay={80}
        closeDelay={150}
      >
        <Menu.Target>
          <UnstyledButton
            aria-label={label}
            aria-current={inFinance ? 'page' : undefined}
            className={cx(
              'flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-sidebar-hover hover:text-on-primary',
              inFinance
                ? 'bg-sidebar-active text-on-primary'
                : 'text-on-sidebar',
            )}
          >
            <Icon size={20} stroke={1.8} aria-hidden />
          </UnstyledButton>
        </Menu.Target>
        <Menu.Dropdown aria-label={label} className='min-w-[220px]'>
          <Menu.Label className='text-sub font-bold text-default'>
            {label}
          </Menu.Label>
          {FINANCE_GROUPS.map((g, i) => (
            <Box key={g.label}>
              {i > 0 && <Menu.Divider />}
              {g.items.map((t) => {
                const active = current === t.value;
                return (
                  <Menu.Item
                    key={t.value}
                    component={Link}
                    to={financeSectionPath(t.value)}
                    aria-current={active ? 'page' : undefined}
                    leftSection={<t.icon size={16} aria-hidden />}
                    className={cx(
                      active && 'bg-primary-soft font-semibold text-primary-fg',
                    )}
                  >
                    {t.label}
                  </Menu.Item>
                );
              })}
            </Box>
          ))}
        </Menu.Dropdown>
      </Menu>
    );
  }

  return (
    <Box>
      <UnstyledButton
        onClick={onRow}
        aria-expanded={open}
        className={cx(
          'flex h-11 w-full items-center gap-3 rounded-xl px-3.5 transition-colors hover:bg-sidebar-hover hover:text-on-primary',
          inFinance ? 'text-on-primary' : 'text-on-sidebar',
        )}
      >
        <Icon size={20} stroke={1.8} aria-hidden />
        <span
          className={cx(
            'flex-1 text-left text-[14.5px]',
            inFinance ? 'font-semibold' : 'font-medium',
          )}
        >
          {label}
        </span>
        <IconChevronRight
          size={16}
          stroke={2}
          aria-hidden
          className={cx(
            'text-sidebar-muted transition-transform',
            open && 'rotate-90',
          )}
        />
      </UnstyledButton>
      <Collapse in={open}>
        <Box
          component='ul'
          aria-label={label}
          className='mb-1 ml-[24px] mt-0.5 list-none border-l-2 border-sidebar-muted/40 p-0 pl-3'
        >
          {FINANCE_GROUPS.map((g) => (
            <li key={g.label}>
              <Box component='ul' className='m-0 list-none p-0'>
                {g.items.map((t) => {
                  const active = current === t.value;
                  return (
                    <li key={t.value}>
                      <Link
                        to={financeSectionPath(t.value)}
                        aria-current={active ? 'page' : undefined}
                        className={cx(
                          'flex h-9 items-center rounded-lg px-3 text-[14px] no-underline transition-colors',
                          active
                            ? 'bg-sidebar-active font-semibold text-on-primary'
                            : 'text-sidebar-muted hover:text-on-primary',
                        )}
                      >
                        <span className='truncate'>{t.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </Box>
            </li>
          ))}
        </Box>
      </Collapse>
    </Box>
  );
};

export default FinanceMenu;
