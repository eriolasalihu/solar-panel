import { Box, Text, UnstyledButton } from '@mantine/core';
import { IconClipboardList, IconHome, IconLogout } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BrandLogo, ConfirmModal } from '@/components/common';
import { ConnectionBadge } from '@/components/field';
import { FIELD_WORKER_REPORT_LOOKS } from '@/config';
import { useAppBar, useFieldEvents, useOnline } from '@/hooks';
import useNotification from '@/hooks/useNotification';
import { ROUTE_PATHS } from '@/routes/paths';
import { useAuthStore } from '@/stores';
import { getMyFieldReports } from '@/api/services';

const NAV = [
  { label: 'Projektet', path: ROUTE_PATHS.TERREN, icon: IconHome },
  {
    label: 'Raportet e mia',
    path: ROUTE_PATHS.TERREN_REPORTS,
    icon: IconClipboardList,
  },
];

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/** "ACE Terren" as the name under the icon when added to the home screen. */
function useAppTitle(title: string) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="apple-mobile-web-app-title"]',
    );
    const before = meta?.content ?? '';
    if (meta) meta.content = title;
    return () => {
      if (meta) meta.content = before;
    };
  }, [title]);
}

/**
 * The contractor's app (/terren): not the admin shell. A big header (logo,
 * who is logged in, the connection, "Dil"), one centered column for the
 * phone, and two big buttons at the bottom. Keeps the screens live: when
 * Rroni reviews a report, the status changes without a refresh and a
 * toast says so.
 */
const FieldWorkerLayout = () => {
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const notify = useNotification();
  const online = useOnline();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const headerRef = useAppBar<HTMLElement>('top');
  const navRef = useAppBar<HTMLElement>('bottom');
  useAppTitle('ACE Terren');

  const { live } = useFieldEvents((event) => {
    if (event.type !== 'report.reviewed' || !event.reportId) return;
    // Say what Rroni decided, in the worker's words.
    void getMyFieldReports(event.projectId)
      .then((reports) => {
        const report = reports.find((r) => r.id === event.reportId);
        if (!report) return;
        const look = FIELD_WORKER_REPORT_LOOKS[report.status];
        if (look.tone === 'danger') {
          notify.error(
            report.reviewNote ?? 'Shiko shënimin e inxhinierit.',
            look.label,
          );
        } else {
          notify.success(`Raporti i ${report.date}`, look.label);
        }
      })
      .catch(() => undefined);
  });

  const logout = () => {
    clearSession();
    queryClient.clear();
    void navigate(ROUTE_PATHS.TERREN_LOGIN, { replace: true });
  };

  return (
    <Box className='min-h-dvh bg-canvas'>
      <Box
        ref={headerRef}
        component='header'
        className='keep-colors sticky top-0 z-[90] bg-navy pt-[env(safe-area-inset-top)] text-on-navy shadow-md'
      >
        <Box className='mx-auto flex max-w-[640px] items-center gap-3 px-4 py-3'>
          <BrandLogo on='dark' height={26} className='shrink-0' />
          <Box className='min-w-0 flex-1'>
            <Text className='truncate text-lg font-bold leading-tight text-on-navy'>
              Terreni
            </Text>
            <Text className='truncate text-sm text-navy-muted'>
              {user?.fullName ?? ''}
            </Text>
          </Box>
          <ConnectionBadge online={online} live={live} />
          <UnstyledButton
            onClick={() => setConfirmLogout(true)}
            aria-label='Dil nga llogaria'
            className={`flex h-12 min-w-12 flex-col items-center justify-center rounded-xl px-2 text-on-navy hover:bg-navy-hover ${FOCUS}`}
          >
            <IconLogout size={24} aria-hidden />
            <span className='text-xs font-semibold'>Dil</span>
          </UnstyledButton>
        </Box>
      </Box>

      <Box
        component='main'
        className='mx-auto w-full max-w-[640px] px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4'
      >
        <Outlet />
      </Box>

      <Box
        ref={navRef}
        component='nav'
        aria-label='Terreni'
        className='fixed inset-x-0 bottom-0 z-[90] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]'
      >
        <Box component='ul' className='mx-auto grid max-w-[640px] grid-cols-2'>
          {NAV.map(({ label, path, icon: Icon }) => (
            <li key={path}>
              <NavLink
                to={path}
                end
                className={`group flex min-h-[64px] flex-col items-center justify-center gap-0.5 px-2 py-1.5 text-navy-fg ${FOCUS}`}
              >
                <span className='flex h-8 w-16 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-accent group-aria-[current=page]:text-on-accent'>
                  <Icon size={26} stroke={1.8} aria-hidden />
                </span>
                <span className='text-sm font-semibold leading-tight'>
                  {label}
                </span>
              </NavLink>
            </li>
          ))}
        </Box>
      </Box>

      <ConfirmModal
        opened={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={logout}
        title='Dil nga llogaria?'
        message='Raportet që nuk i ke dërguar mbeten në këtë telefon.'
        confirmLabel='Dil'
        tone='neutral'
      />
    </Box>
  );
};

export default FieldWorkerLayout;
