import { Box, Text } from '@mantine/core';
import { useReducedMotion } from '@mantine/hooks';
import {
  IconBuildingFactory2,
  IconTruckDelivery,
  IconUsers,
} from '@tabler/icons-react';
import { BrandLogo } from '@/components/common';
import { lazy, Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import SceneBoundary from '@/components/solar3d/SceneBoundary';

const SolarScene = lazy(() => import('@/components/solar3d/SolarScene'));

const HIGHLIGHTS = [
  { icon: IconUsers, text: 'Partnerët në gjithë Kosovën në një listë' },
  { icon: IconBuildingFactory2, text: 'Furnitorët dhe çfarë dërgojnë' },
  { icon: IconTruckDelivery, text: 'Nga porosia deri te instalimi' },
];

const Logo = ({ dark = false }: { dark?: boolean }) => (
  <BrandLogo on={dark ? 'dark' : 'light'} height={36} />
);

// Split screen: the 3D solar farm on the left (desktop only), the form on the
// right. Locked to one viewport height: the scene absorbs whatever space is
// left, and the highlight list drops out on short laptop screens.
const AuthLayout = () => {
  const reduceMotion = useReducedMotion();

  return (
    <Box className='grid h-dvh grid-cols-1 overflow-hidden bg-canvas lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]'>
      <Box className='keep-colors relative hidden min-h-0 overflow-hidden bg-navy lg:flex lg:flex-col'>
        {/* The sun's warm glow from the top right, over the logo navy. */}
        <div className='pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_80%_0%,rgb(var(--c-accent)/0.22)_0%,transparent_45%)]' />
        <div className='pointer-events-none absolute -right-20 -top-20 h-96 w-96 rounded-full bg-primary/25 blur-3xl' />

        <Box className='relative z-10 p-8 xl:p-10'>
          <Logo dark />
        </Box>

        <Box className='relative min-h-0 flex-1'>
          <SceneBoundary>
            <Suspense fallback={null}>
              <SolarScene
                animate={!reduceMotion}
                cameraPosition={[9.5, 6.4, 12]}
              />
            </Suspense>
          </SceneBoundary>
        </Box>

        <Box className='relative z-10 p-8 pt-0 xl:p-10 xl:pt-0'>
          <Text className='max-w-md text-2xl font-semibold leading-tight text-on-navy xl:text-3xl'>
            Fuqizo projektet pas çdo instalimi.
          </Text>
          <Box className='mt-5 flex flex-col gap-3 [@media(max-height:760px)]:hidden'>
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <Box key={text} className='flex items-center gap-3'>
                <span className='flex h-8 w-8 items-center justify-center rounded-lg bg-on-navy/10 text-accent ring-1 ring-on-navy/10'>
                  <Icon size={16} />
                </span>
                <Text className='text-sm text-navy-muted'>{text}</Text>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>

      {/* overflow-y-auto is only a safety net for very short screens
          (e.g. a phone in landscape); normal sizes fit without scrolling. */}
      <Box className='flex min-h-0 flex-col items-center justify-center overflow-y-auto px-4 py-3 sm:px-8 sm:py-6'>
        <Box className='mb-4 sm:mb-6 lg:hidden'>
          <Logo />
        </Box>
        <Box className='w-full max-w-[400px]'>
          <Outlet />
        </Box>
        <Text className='mt-6 text-xs text-tertiary [@media(max-height:700px)]:hidden'>
          © {new Date().getFullYear()} ACSOLAR
        </Text>
      </Box>
    </Box>
  );
};

export default AuthLayout;
