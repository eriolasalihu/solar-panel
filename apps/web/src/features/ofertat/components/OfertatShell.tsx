import { Box, Tabs } from '@mantine/core';
import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  BAR_TAB,
  BAR_TABS_LIST,
  cx,
  DpPageHeader,
  EmptyState,
  PageLoader,
  TopBarCenterSlot,
} from '@/components/common';
import { ROUTE_PATHS } from '@/routes/paths';
import { useOfertatMe } from '../queries';
import { LIMIT_TABS, OFERTAT_PATHS, PAGE_TABS } from '../routes';

/**
 * Lets a page through only while Ofertat is on for this login. Flag off:
 * the calculator stays where it was (B-3). On but closed to this login
 * (field workers, sales): says so.
 */
export const OfertatGate = ({ children }: { children: ReactNode }) => {
  const { me, pending, isError } = useOfertatMe();
  if (pending) return <PageLoader />;
  if (isError || !me.enabled) {
    return <Navigate to={ROUTE_PATHS.ENGINEER_CALC} replace />;
  }
  if (me.access === 'NONE') {
    return (
      <EmptyState title='Ofertat' className='mt-10'>
        Ofertat nuk janë të hapura për ju.
      </EmptyState>
    );
  }
  return children;
};

/** The page tabs' short names, for the dark bar on a tablet. */
const SHORT: Record<string, string> = {
  [OFERTAT_PATHS.LIMITS]: 'Kufijtë',
  [OFERTAT_PATHS.REPORT]: 'Raporti',
};

/** The page tab a path belongs to. */
const pageTabOf = (pathname: string) =>
  pathname.startsWith(OFERTAT_PATHS.LIMITS)
    ? OFERTAT_PATHS.LIMITS
    : pathname.startsWith(OFERTAT_PATHS.REPORT)
      ? OFERTAT_PATHS.REPORT
      : OFERTAT_PATHS.LIST;

/**
 * The frame of every Ofertat page: the title, the page tabs (Ofertat ·
 * Kufijtë e rojës · Raporti i rojës) and, under Kufijtë, its four sub-tabs.
 * From a tablet up the page tabs sit in the middle of the dark top bar,
 * like Stoku's switch (a tablet shows their short names); on a phone they
 * stay under the title.
 * The limits pages and the report open to who may see them (viewLimits).
 */
export const OfertatShell = ({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { me } = useOfertatMe();
  const pageTab = pageTabOf(pathname);
  const tabs = PAGE_TABS.filter(
    (t) => t.path === OFERTAT_PATHS.LIST || me.can.viewLimits,
  );
  const limitTab =
    [...LIMIT_TABS].reverse().find((t) => pathname.startsWith(t.path))?.path ??
    OFERTAT_PATHS.LIMITS;
  const closed = pageTab !== OFERTAT_PATHS.LIST && !me.can.viewLimits;
  const barCenter = useContext(TopBarCenterSlot);
  const pageTabs = (
    <Tabs.List
      aria-label='Pjesët e Ofertave'
      className={barCenter ? BAR_TABS_LIST : undefined}
    >
      {tabs.map((t) => (
        <Tabs.Tab
          key={t.path}
          value={t.path}
          className={barCenter ? BAR_TAB : undefined}
        >
          {barCenter && SHORT[t.path] ? (
            <>
              <span className='max-lg:hidden'>{t.label}</span>
              <span className='lg:hidden'>{SHORT[t.path]}</span>
            </>
          ) : (
            t.label
          )}
        </Tabs.Tab>
      ))}
    </Tabs.List>
  );

  return (
    <Box>
      <DpPageHeader
        title={title}
        description={description}
        action={action}
        className='mb-5'
      />
      <Tabs
        value={pageTab}
        onChange={(v) => {
          if (v) void navigate(v);
        }}
        keepMounted={false}
        className={cx(!barCenter && 'mb-5')}
      >
        {barCenter ? createPortal(pageTabs, barCenter) : pageTabs}
      </Tabs>
      {pageTab === OFERTAT_PATHS.LIMITS && !closed && (
        <Tabs
          value={limitTab}
          onChange={(v) => {
            if (v) void navigate(v);
          }}
          keepMounted={false}
          variant='outline'
          className='mb-5'
        >
          <Tabs.List>
            {LIMIT_TABS.map((t) => (
              <Tabs.Tab key={t.path} value={t.path}>
                {t.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs>
      )}
      {closed ? (
        <EmptyState title='Pa leje' compact>
          Kufijtë e rojës i shohin pronarët, inxhinieri kryesor dhe Financa.
        </EmptyState>
      ) : (
        <Box key={pathname} className='tab-fade-in'>
          {children}
        </Box>
      )}
    </Box>
  );
};
