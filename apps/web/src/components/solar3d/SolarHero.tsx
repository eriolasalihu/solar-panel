import { Box, RingProgress, Skeleton, Text } from '@mantine/core';
import { useReducedMotion } from '@mantine/hooks';
import { IconSun } from '@tabler/icons-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { ENTITY_COLORS } from '@/config';
import SceneBoundary from './SceneBoundary';

// three.js is ~600 kB; load it in its own chunk so the rest of the app
// doesn't wait for it.
const SolarScene = lazy(() => import('./SolarScene'));

const PARTNER_COLOR = ENTITY_COLORS.partners;
const SUPPLIER_COLOR = ENTITY_COLORS.suppliers;

const kosovoTime = new Intl.DateTimeFormat('sq-AL', {
  timeZone: 'Europe/Belgrade',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const kosovoDate = new Intl.DateTimeFormat('sq-AL', {
  timeZone: 'Europe/Belgrade',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** Re-renders every 30 s so the clock card stays current. */
const useNow = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
};

const glass =
  'rounded-2xl bg-white/70 ring-1 ring-white/80 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur-md';

type SolarHeroProps = {
  greeting: string;
  firstName?: string;
  partners: number;
  suppliers: number;
  loading: boolean;
};

// Daytime hero: sky gradient, the 3D farm in daylight, and glass cards on top.
const SolarHero = ({
  greeting,
  firstName,
  partners,
  suppliers,
  loading,
}: SolarHeroProps) => {
  const reduceMotion = useReducedMotion();
  const now = useNow();
  const total = partners + suppliers;
  const partnerShare = total ? (partners / total) * 100 : 0;

  return (
    <Box className='keep-colors relative isolate overflow-hidden rounded-[28px] bg-[linear-gradient(180deg,#a9d1ff_0%,#d7eaff_45%,#f3f9ff_100%)] ring-1 ring-white shadow-[0_10px_40px_rgba(30,64,120,0.12)]'>
      {/* Sun haze, top right */}
      <div className='pointer-events-none absolute -right-16 -top-24 -z-10 h-80 w-80 rounded-full bg-blue-200/70 blur-3xl' />

      {/* The farm fills the right side on desktop and sits under the text on phones. */}
      <Box className='absolute inset-x-0 bottom-0 top-[42%] cursor-grab active:cursor-grabbing md:left-[38%] md:top-0 [&>div]:![touch-action:pan-y]'>
        <SceneBoundary>
          <Suspense
            fallback={
              <Skeleton className='absolute inset-6 !bg-white/40' radius='xl' />
            }
          >
            <SolarScene
              variant='day'
              animate={!reduceMotion}
              cameraPosition={[7, 4.6, 9]}
            />
          </Suspense>
        </SceneBoundary>
      </Box>

      <Box className='pointer-events-none relative flex min-h-[520px] flex-col justify-between gap-6 p-5 sm:p-8 md:min-h-[380px]'>
        <Box className='flex items-start justify-between gap-4'>
          <Box className='max-w-xl'>
            <Text className='flex items-center gap-1.5 text-sm font-medium text-slate-600'>
              {greeting}
              {firstName ? `, ${firstName}` : ''}
              <IconSun size={16} className='text-amber-500' />
            </Text>
            <Text
              component='h1'
              className='mt-2 text-3xl font-semibold leading-tight text-slate-900 sm:text-4xl'
            >
              Rrjeti juaj solar{' '}
              <span className='whitespace-nowrap bg-gradient-to-r from-blue-600 to-blue-800 bg-clip-text text-transparent'>
                me një shikim
              </span>
            </Text>
          </Box>

          <Box className={`${glass} hidden px-4 py-3 text-right sm:block`}>
            <Text className='text-xs text-slate-500'>
              {kosovoDate.format(now)}
            </Text>
            <Text className='text-2xl font-semibold tabular-nums text-slate-900'>
              {kosovoTime.format(now)}
            </Text>
            <Text className='text-[11px] text-slate-400'>Ora e Kosovës</Text>
          </Box>
        </Box>

        <Box
          className={`${glass} pointer-events-auto flex w-full max-w-sm items-center gap-4 p-4`}
        >
          <Box className='min-w-0 flex-1'>
            <Text className='text-xs font-medium text-slate-500'>
              Rrjeti i biznesit
            </Text>
            <Text className='text-3xl font-semibold text-slate-900'>
              {loading ? '–' : total}
            </Text>
            <Box className='mt-2 flex gap-4 text-xs text-slate-600'>
              <span className='flex items-center gap-1.5'>
                <span
                  className='h-2 w-2 rounded-full'
                  style={{ background: PARTNER_COLOR }}
                />
                Partnerë{' '}
                <b className='text-slate-900'>{loading ? '–' : partners}</b>
              </span>
              <span className='flex items-center gap-1.5'>
                <span
                  className='h-2 w-2 rounded-full'
                  style={{ background: SUPPLIER_COLOR }}
                />
                Furnitorë{' '}
                <b className='text-slate-900'>{loading ? '–' : suppliers}</b>
              </span>
            </Box>
          </Box>
          <RingProgress
            size={84}
            thickness={8}
            roundCaps
            aria-label={`${Math.round(partnerShare)}% partnerë, ${Math.round(100 - partnerShare)}% furnitorë`}
            sections={
              total
                ? [
                    { value: partnerShare, color: PARTNER_COLOR },
                    { value: 100 - partnerShare, color: SUPPLIER_COLOR },
                  ]
                : [{ value: 100, color: '#e2e8f0' }]
            }
            label={
              <Text className='text-center text-[11px] leading-tight text-slate-500'>
                {total ? `${Math.round(partnerShare)}%` : '—'}
                <br />
                partnerë
              </Text>
            }
          />
        </Box>
      </Box>

      <Text className='pointer-events-none absolute bottom-3 right-4 text-[11px] text-slate-500'>
        Pamje 3D · tërhiqni për ta rrotulluar
      </Text>
    </Box>
  );
};

export default SolarHero;
