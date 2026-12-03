import { Box, Tabs } from '@mantine/core';
import type { ReactNode } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { DpPageHeader, EmptyState, PageLoader } from '@/components/common';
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
        className='mb-5'
      >
        <Tabs.List>
          {tabs.map((t) => (
            <Tabs.Tab key={t.path} value={t.path}>
              {t.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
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
