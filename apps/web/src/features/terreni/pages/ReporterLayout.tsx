import { Box, Text, UnstyledButton } from '@mantine/core';
import {
  IconChevronLeft,
  IconCloudUpload,
  IconLogout,
  IconWifi,
  IconWifiOff,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { BrandLogo, ConfirmModal, cx } from '@/components/common';
import { useAppBar } from '@/hooks';
import useNotification from '@/hooks/useNotification';
import { useOnline } from '@/hooks/useOnline';
import { useAuthStore } from '@/stores';
import { createTerreniApi } from '@/features/terreni/api';
import { resetQueueMemory, useOfflineQueue } from '@/features/terreni/offline';
import {
  clearServiceWorkerData,
  applyTerreniManifest,
} from '../pwa/registerSw';
import {
  useReporterContext,
  useTerreniEvents,
} from '@/features/terreni/queries';
import { TERRENI_PATHS } from '../routes';
import type { ReporterHead } from '@/features/terreni/components';
import { REPORT_STATUS_LABELS } from '@/features/terreni/shared';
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
  const [head, setHead] = useState<ReporterHead | null>(null);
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
        className={cx(
          'keep-colors sticky top-0 z-[90] bg-navy pt-[env(safe-area-inset-top)] text-on-navy shadow-md',
          head && 'rounded-b-[20px]',
        )}
      >
        {head ? (
          <Box className='mx-auto max-w-[640px] px-4 pb-4 pt-3'>
            <div className='flex min-h-10 items-center gap-2'>
              {head.back ? (
                <UnstyledButton
                  onClick={head.back.onClick}
                  aria-label={head.back.label}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-on-navy hover:bg-navy-hover ${FOCUS}`}
                >
                  <IconChevronLeft size={22} aria-hidden />
                </UnstyledButton>
              ) : (
                <span className='text-[11px] font-bold uppercase tracking-[0.08em] text-navy-muted'>
                  ACE Terreni
                </span>
              )}
              <span className='min-w-0 flex-1 truncate text-center text-[15px] font-semibold text-on-navy'>
                {head.center ?? ''}
              </span>
              {(!online || queue.pending > 0 || !head.back) && (
                <SyncBadge
                  online={online}
                  live={live}
                  pending={queue.pending}
                />
              )}
              {!head.back && (
                <UnstyledButton
                  onClick={() => setConfirmLogout(true)}
                  aria-label='Dil nga llogaria'
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-on-navy hover:bg-navy-hover ${FOCUS}`}
                >
                  <IconLogout size={20} aria-hidden />
                </UnstyledButton>
              )}
              {head.back && online && !queue.pending && (
                <span className='w-10 shrink-0' aria-hidden />
              )}
            </div>
            {head.over && (
              <Text className='mt-1 truncate text-[13px] text-navy-muted'>
                {head.over}
              </Text>
            )}
            <Text
              component='h1'
              className='truncate text-[24px] font-extrabold leading-tight text-on-navy'
            >
              {head.title}
            </Text>
            {head.under && (
              <Text className='mt-0.5 text-[13px] text-navy-muted'>
                {head.under}
              </Text>
            )}
          </Box>
        ) : (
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
        )}
        {!online && !head && (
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
        <Outlet context={{ setHead }} />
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
