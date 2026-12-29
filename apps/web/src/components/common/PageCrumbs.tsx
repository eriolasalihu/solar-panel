import { Box } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { Fragment, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { TopBarSlot } from './topBarSlot';

export type Crumb = { label: string; to?: string };

/**
 * Where the page is, in the app's dark top bar from a tablet up: the
 * parents as quiet links, the page itself in bold, then whatever `children` adds (a
 * status). Without it the bar shows the open menu item's name. A phone's
 * bar has the brand instead, so the page keeps its own title there.
 */
export const PageCrumbs = ({
  items,
  children,
}: {
  items: Crumb[];
  children?: ReactNode;
}) => {
  const slot = useContext(TopBarSlot);
  if (!slot) return null;
  return createPortal(
    <Box
      component='nav'
      aria-label='Ku jeni'
      className='flex min-w-0 items-center gap-2'
    >
      <Box
        component='ol'
        className='m-0 flex min-w-0 list-none items-center gap-1 p-0 text-sm'
      >
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <Fragment key={`${c.label}-${i}`}>
              {i > 0 && (
                <IconChevronRight
                  size={14}
                  aria-hidden
                  className='shrink-0 text-sidebar-muted'
                />
              )}
              <li className={last ? 'min-w-0' : 'shrink-0'}>
                {c.to && !last ? (
                  <Link
                    to={c.to}
                    className='rounded-md px-1.5 py-1 text-on-sidebar/80 no-underline transition-colors hover:bg-sidebar-hover hover:text-on-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent'
                  >
                    {c.label}
                  </Link>
                ) : (
                  <span
                    aria-current={last ? 'page' : undefined}
                    className={
                      last
                        ? 'block truncate px-1.5 font-semibold text-on-primary'
                        : 'px-1.5 text-on-sidebar/80'
                    }
                  >
                    {c.label}
                  </span>
                )}
              </li>
            </Fragment>
          );
        })}
      </Box>
      {children && <Box className='shrink-0'>{children}</Box>}
    </Box>,
    slot,
  );
};
