import { Box, Text, UnstyledButton } from '@mantine/core';
import {
  IconCloudUpload,
  IconLogout,
  IconWifi,
  IconWifiOff,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { BrandLogo, ConfirmModal } from '@/components/common';
import { cx } from '@/components/common/cx';
import { useAppBar } from '@/hooks';
import useNotification from '@/hooks/useNotification';
import { useOnline } from '@/hooks/useOnline';
import { useAuthStore } from '@/stores';
import { createTerreniApi } from '../api';
import { useOfflineQueue } from '../offline';
import { resetQueueMemory } from '../offline/store';
import {
  clearServiceWorkerData,
  applyTerreniManifest,
} from '../pwa/registerSw';
import { useReporterContext, useTerreniEvents } from '../queries';
import { TERRENI_PATHS } from '../routes';
import { REPORT_STATUS_LABELS } from '../shared/terreni-blueprint';
import '../terreni.css';

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/** Connection and queue in one badge: online / offline, and what waits. */
const SyncBadge = ({
  online,
  live,
  pending,
}: {
  online: boolean;
  live: boolean;
  pending: number;
}) => (
  <span
    role='status'
    aria-label={
      pending
        ? `${pending} raporte në pritje për dërgim`
        : online
          ? 'Ka internet'
          : 'Pa internet'
    }
    className={cx(
      'flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold',
      pending
        ? 'bg-warning-soft text-warning-fg'
        : online
          ? 'bg-success-soft text-success-fg'
          : 'bg-danger-soft text-danger-fg',
    )}
  >
    {pending ? (
      <IconCloudUpload size={16} aria-hidden />
    ) : online ? (
      <IconWifi size={16} aria-hidden />
    ) : (
      <IconWifiOff size={16} aria-hidden />
    )}
    <span
      className={pending || !online ? '' : 'sr-only min-[420px]:not-sr-only'}
    >
      {pending ? `Në pritje (${pending})` : online ? 'Online' : 'Pa internet'}
    </span>
    {online && live && !pending && (
      <span
        aria-hidden
        className='h-2 w-2 animate-pulse rounded-full bg-success-solid motion-reduce:animate-none'
      />
    )}
  </span>
);

/**
 * The reporter's app (/raportuesi): not the office shell. A navy header
 * (logo, his project, the connection and the send queue, "Dil"), one
 * centred column for the phone. Installs as "ACE Terreni". Live: when the
 * engineer reviews a report, a toast says so.
 */
const ReporterLayout = () => {
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const notify = useNotification();
  const online = useOnline();
  const headerRef = useAppBar<HTMLElement>('top');
  const [confirmLogout, setConfirmLogout] = useState(false);
  const context = useReporterContext();
  const queue = useOfflineQueue();

  useEffect(() => applyTerreniManifest(), []);
  // Both screens are fetched now, so the offline shell has them even when
  // the reporter loses the signal before opening the form.
  useEffect(() => {
    void import('./ReporterHomePage');
    void import('./ReporterReportPage');
  }, []);

  const { live } = useTerreniEvents((event) => {
    if (event.type !== 'report.reviewed' || !event.reportId) return;
    void createTerreniApi()
      .myReport(event.reportId)
      .then((report) => {
        const label = REPORT_STATUS_LABELS[report.status];
        if (report.status === 'REJECTED') {
          notify.error(
            report.reviewNote ?? 'Shiko shënimin e inxhinierit.',
            label,
          );
        } else {
          notify.success(
            `${report.phase.nr} ${report.phase.shortTitle}`,
            label,
          );
        }
      })
      .catch(() => undefined);
  });

  const logout = () => {
    clearSession();
    queryClient.clear();
    clearServiceWorkerData();
    resetQueueMemory();
    void navigate(TERRENI_PATHS.REPORTER_LOGIN, { replace: true });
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
              {context.data?.project?.title ?? 'Terreni'}
            </Text>
            <Text className='truncate text-sm text-navy-muted'>
              {user?.fullName ?? ''}
            </Text>
          </Box>
          <SyncBadge online={online} live={live} pending={queue.pending} />
          <UnstyledButton
            onClick={() => setConfirmLogout(true)}
            aria-label='Dil nga llogaria'
            className={`flex h-12 min-w-12 flex-col items-center justify-center rounded-xl px-2 text-on-navy hover:bg-navy-hover ${FOCUS}`}
          >
            <IconLogout size={24} aria-hidden />
            <span className='text-xs font-semibold'>Dil</span>
          </UnstyledButton>
        </Box>
        {!online && (
          <Box className='bg-warning-soft py-1 text-center text-xs font-semibold text-warning-fg'>
            Pa internet · të dhëna të ruajtura · raportet dërgohen vetë kur të
            ketë sinjal
          </Box>
        )}
      </Box>

      <Box
        component='main'
        className='mx-auto w-full max-w-[640px] px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-4'
      >
        <Outlet />
      </Box>

      <ConfirmModal
        opened={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={logout}
        title='Dil nga llogaria?'
        message={
          queue.pending
            ? `${queue.pending} raporte presin dërgimin: mbeten në këtë telefon dhe dërgohen kur të hysh përsëri.`
            : 'Raportet e dërguara mbeten te inxhinieri.'
        }
        submitLabel='Dil'
        tone='neutral'
      />
    </Box>
  );
};

export default ReporterLayout;
