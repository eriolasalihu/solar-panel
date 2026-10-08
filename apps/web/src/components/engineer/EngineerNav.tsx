import { Box } from '@mantine/core';
import { NavLink } from 'react-router-dom';
import { ENGINEER_NAV } from '@/config';

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * The workspace's five buttons. On a phone they sit fixed at the bottom
 * (above the home indicator), the active one in a yellow pill as in the
 * PDF; from `md` up the same five form a bar above the content.
 * NavLink marks the active one with aria-current="page".
 */
const EngineerNav = () => (
  <>
    <Box
      component='nav'
      aria-label='Inxhinieri'
      className='fixed inset-x-0 bottom-0 z-[90] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur md:hidden'
    >
      <Box component='ul' className='grid grid-cols-5'>
        {ENGINEER_NAV.map(({ label, path, icon: Icon, end }) => (
          <li key={path}>
            <NavLink
              to={path}
              end={end}
              className={`group flex min-h-[60px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-navy-fg ${FOCUS}`}
            >
              <span className='flex h-8 w-14 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-accent group-aria-[current=page]:text-on-accent'>
                <Icon size={24} stroke={1.8} aria-hidden />
              </span>
              <span className='text-[13px] font-semibold leading-tight'>
                {label}
              </span>
            </NavLink>
          </li>
        ))}
      </Box>
    </Box>

    <Box
      component='nav'
      aria-label='Inxhinieri'
      className='mb-6 hidden md:block'
    >
      <Box
        component='ul'
        className='flex gap-1 rounded-2xl bg-surface-muted p-1 ring-1 ring-line'
      >
        {ENGINEER_NAV.map(({ label, path, icon: Icon, end }) => (
          <li key={path} className='flex-1'>
            <NavLink
              to={path}
              end={end}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-3 text-base font-semibold text-navy-fg transition-colors hover:bg-surface aria-[current=page]:bg-accent aria-[current=page]:text-on-accent ${FOCUS}`}
            >
              <Icon size={20} aria-hidden />
              {label}
            </NavLink>
          </li>
        ))}
      </Box>
    </Box>
  </>
);

export default EngineerNav;
