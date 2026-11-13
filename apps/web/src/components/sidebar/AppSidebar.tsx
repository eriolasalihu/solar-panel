import { Box, NavLink, Text } from '@mantine/core';
import { NavLink as RouterNavLink, useLocation } from 'react-router-dom';
import { useNavSections, useRoles } from '@/hooks';
import BrandMark from './BrandMark';
import { isActivePath } from './mobileTabs';

/**
 * The admin navigation: a navy panel that floats on the page with round
 * corners. Its colours are the `sidebar` tokens, which have their own
 * values in the dark scheme.
 */
const AppSidebar = () => {
  const { pathname } = useLocation();
  // The stock manager's menu is shorter (useNavSections).
  const sections = useNavSections();
  const { isAdmin } = useRoles();

  return (
    <Box className='flex h-full flex-col rounded-[24px] bg-sidebar px-3.5 py-[22px] text-on-sidebar'>
      {/* Only admins carry the tag; everyone else just sees the logo. */}
      <BrandMark
        on='sidebar'
        admin={isAdmin}
        className='px-2.5 pb-3.5 pt-0.5'
      />

      <Box
        component='nav'
        className='-mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
      >
        {sections.map((section) => (
          <Box key={section.title}>
            <Text className='px-3.5 pb-1.5 pt-[18px] text-label uppercase tracking-label text-sidebar-muted'>
              {section.title}
            </Text>
            <Box className='flex flex-col gap-0.5'>
              {section.items.map(({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  component={RouterNavLink}
                  to={path}
                  label={label}
                  active={isActivePath(pathname, path)}
                  leftSection={<Icon size={20} stroke={1.8} />}
                  classNames={{
                    root: 'h-11 rounded-xl px-3.5 text-on-sidebar transition-colors hover:bg-sidebar-hover hover:text-on-primary data-[active]:!bg-sidebar-active data-[active]:!text-on-primary',
                    section: 'me-3',
                    label:
                      'text-[14.5px] font-medium [[data-active]_&]:font-semibold',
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
