import { Box, Menu, UnstyledButton } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import { Link, useLocation } from 'react-router-dom';
import { cx } from '@/components/common';
import {
  FINANCE_GROUPS,
  financeSectionOf,
  financeSectionPath,
} from '@/features/finance/nav';
import { ROUTE_PATHS } from '@/routes/paths';
import { isActivePath } from './mobileTabs';

type MobileFinanceTabProps = {
  label: string;
  icon: Icon;
  /** "Më shumë" is open, so no tab is marked. */
  moreOpen: boolean;
  /** A page was picked (closes "Më shumë"). */
  onNavigate: () => void;
  className: string;
  onClassName: string;
};

/**
 * "Financa" in the phone's bottom bar. A tap opens its pages above the
 * bar, grouped like the sidebar's list, with the open one marked.
 */
const MobileFinanceTab = ({
  label,
  icon: Icon,
  moreOpen,
  onNavigate,
  className,
  onClassName,
}: MobileFinanceTabProps) => {
  const { pathname, search } = useLocation();
  const inFinance = isActivePath(pathname, ROUTE_PATHS.FINANCE);
  const on = !moreOpen && inFinance;
  const current = inFinance ? financeSectionOf(pathname, search) : null;

  return (
    <Menu position='top' offset={10} width={260} withArrow shadow='md'>
      <Menu.Target>
        <UnstyledButton
          aria-current={on ? 'page' : undefined}
          className={cx(className, on && onClassName)}
        >
          <Icon
            size={24}
            stroke={1.8}
            aria-hidden
            className={cx(on && 'text-on-sidebar')}
          />
          <span className='max-w-full truncate'>{label}</span>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown aria-label={label}>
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
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  leftSection={<t.icon size={18} aria-hidden />}
                  className={cx(
                    'min-h-11 text-base',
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
};

export default MobileFinanceTab;
