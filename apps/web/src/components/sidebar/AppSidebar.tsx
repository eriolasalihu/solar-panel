import { Box, NavLink, Text } from '@mantine/core';
import {
  IconBuildingFactory2,
  IconLayoutDashboard,
  IconSun,
  IconUsers,
} from '@tabler/icons-react';
import { NavLink as RouterNavLink, useLocation } from 'react-router-dom';
import { ENV_VARIABLES } from '@/config';
import { ROUTE_PATHS } from '@/routes/paths';

const NAV_SECTIONS = [
  {
    title: 'Overview',
    items: [
      {
        label: 'Dashboard',
        path: ROUTE_PATHS.DASHBOARD,
        icon: IconLayoutDashboard,
      },
    ],
  },
  {
    title: 'Network',
    items: [
      { label: 'Partners', path: ROUTE_PATHS.PARTNERS, icon: IconUsers },
      {
        label: 'Suppliers',
        path: ROUTE_PATHS.SUPPLIERS,
        icon: IconBuildingFactory2,
      },
    ],
  },
];

const AppSidebar = () => {
  const { pathname } = useLocation();

  const isActive = (path: string) =>
    path === '/'
      ? pathname === '/'
      : pathname === path || pathname.startsWith(`${path}/`);

  return (
    <Box className='flex h-full flex-col bg-[#0b1220] text-slate-300'>
      <Box className='flex h-[66px] items-center gap-3 px-5'>
        <span className='flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 shadow-lg shadow-amber-500/30'>
          <IconSun size={20} className='text-white' />
        </span>
        <Box>
          <Text className='text-sm font-semibold leading-tight text-white'>
            {ENV_VARIABLES.APP_NAME}
          </Text>
          <Text className='text-[11px] text-slate-500'>Admin</Text>
        </Box>
      </Box>

      <Box component='nav' className='flex flex-1 flex-col gap-5 px-3 py-4'>
        {NAV_SECTIONS.map((section) => (
          <Box key={section.title}>
            <Text className='px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-slate-500'>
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
                    root: 'rounded-xl px-3 py-2.5 text-slate-300 transition-colors hover:bg-white/5 hover:text-white data-[active]:!bg-amber-400/15 data-[active]:!text-amber-300',
                    label: 'text-sm font-medium',
                  }}
                />
              ))}
            </Box>
          </Box>
        ))}
      </Box>

      <Box className='m-3 rounded-2xl bg-gradient-to-br from-amber-400/20 to-orange-500/10 p-4 ring-1 ring-amber-300/20'>
        <Text className='text-sm font-semibold text-white'>China → Kosovo</Text>
        <Text className='mt-1 text-xs text-slate-400'>
          Suppliers, partners and installs in one place.
        </Text>
      </Box>
    </Box>
  );
};

export default AppSidebar;
