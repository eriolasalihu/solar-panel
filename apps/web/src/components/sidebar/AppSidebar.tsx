import { Box, NavLink, Text } from '@mantine/core';
import { NavLink as RouterNavLink, useLocation } from 'react-router-dom';
import { BrandLogo } from '@/components/common';
import { useNavSections } from '@/hooks';
import { StockRole } from '@/interfaces';
import { useAuthStore } from '@/stores';

/**
 * The admin navigation: navy from the tokens (`keep-colors` pins it to the
 * light values, so it stays the logo navy in dark mode too).
 */
const AppSidebar = () => {
  const { pathname } = useLocation();
  // The stock manager's menu is shorter (useNavSections).
  const sections = useNavSections();
  const isAdmin = useAuthStore((s) => s.user?.stockRole) === StockRole.ADMIN;

  const isActive = (path: string) =>
    path === '/'
      ? pathname === '/'
      : pathname === path || pathname.startsWith(`${path}/`);

  return (
    <Box className='keep-colors flex h-full flex-col bg-navy text-on-navy'>
      <Box className='flex h-[66px] items-center gap-2.5 px-5'>
        <BrandLogo on='dark' height={30} />
        {/* Only admins carry the tag; everyone else just sees the logo. */}
        {isAdmin && (
          <span className='rounded-md bg-on-navy/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-navy-muted'>
            Admin
          </span>
        )}
      </Box>

      <Box
        component='nav'
        className='flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 py-4'
      >
        {sections.map((section) => (
          <Box key={section.title}>
            <Text className='px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-navy-muted'>
              {section.title}
            </Text>
            <Box className='flex flex-col gap-1'>
              {section.items.map(({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  component={RouterNavLink}
                  to={path}
                  label={label}
                  active={isActive(path)}
                  leftSection={<Icon size={19} stroke={1.6} />}
                  classNames={{
                    root: 'rounded-xl px-3 py-2.5 text-on-navy/85 transition-colors hover:bg-navy-hover hover:text-on-navy data-[active]:!bg-primary data-[active]:!text-on-primary',
                    label: 'text-sm font-medium',
                  }}
                />
              ))}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default AppSidebar;
