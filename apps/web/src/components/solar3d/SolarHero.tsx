import { Box, Skeleton, Text } from '@mantine/core';
import { useReducedMotion } from '@mantine/hooks';
import { IconBolt } from '@tabler/icons-react';
import { lazy, Suspense, type ReactNode } from 'react';

// three.js is ~600 kB; load it in its own chunk so the rest of the app
// doesn't wait for it.
const SolarScene = lazy(() => import('./SolarScene'));

type HeroStat = { label: string; value: ReactNode };

type SolarHeroProps = {
  title: string;
  subtitle: string;
  stats: HeroStat[];
};

const SolarHero = ({ title, subtitle, stats }: SolarHeroProps) => {
  const reduceMotion = useReducedMotion();

  return (
    <Box className='relative overflow-hidden rounded-3xl bg-[radial-gradient(120%_120%_at_85%_10%,#3b2a12_0%,#14213a_38%,#0b1220_75%)] shadow-xl ring-1 ring-white/10'>
      {/* Warm horizon glow behind the scene */}
      <div className='pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-amber-400/25 blur-3xl' />

      <Box className='relative grid min-h-[340px] grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]'>
        <Box className='relative z-10 flex flex-col justify-center gap-6 p-6 sm:p-8 lg:p-10'>
          <Box>
            <span className='inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-medium text-amber-300 ring-1 ring-amber-300/30'>
              <IconBolt size={14} />
              ACSOLAR control center
            </span>
            <Text className='mt-4 text-3xl font-semibold leading-tight text-white sm:text-4xl'>
              {title}
            </Text>
            <Text className='mt-2 max-w-md text-sm text-slate-300'>
              {subtitle}
            </Text>
          </Box>

          <Box className='grid max-w-md grid-cols-3 gap-3'>
            {stats.map((stat) => (
              <Box
                key={stat.label}
                className='rounded-2xl bg-white/[0.06] px-4 py-3 ring-1 ring-white/10 backdrop-blur'
              >
                <Text className='text-2xl font-semibold text-white'>
                  {stat.value}
                </Text>
                <Text className='text-xs text-slate-400'>{stat.label}</Text>
              </Box>
            ))}
          </Box>
        </Box>

        <Box className='relative h-[280px] cursor-grab active:cursor-grabbing lg:h-auto'>
          <Suspense
            fallback={
              <Skeleton className='absolute inset-6 !bg-white/5' radius='xl' />
            }
          >
            <SolarScene animate={!reduceMotion} />
          </Suspense>
          <Text className='pointer-events-none absolute bottom-3 right-4 text-[11px] text-slate-500'>
            3D preview · drag to rotate
          </Text>
        </Box>
      </Box>
    </Box>
  );
};

export default SolarHero;
