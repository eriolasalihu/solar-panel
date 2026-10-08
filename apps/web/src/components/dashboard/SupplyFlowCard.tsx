import { Box, Skeleton } from '@mantine/core';
import { useReducedMotion } from '@mantine/hooks';
import {
  IconAddressBook,
  IconHomeBolt,
  IconSolarPanel2,
  IconWorld,
} from '@tabler/icons-react';
import { lazy, Suspense, useId } from 'react';
import { Card, SectionHeader, StatCard } from '@/components/common';
import SceneBoundary from '@/components/solar3d/SceneBoundary';

const HouseScene = lazy(() => import('@/components/solar3d/HouseScene'));

type SupplyFlowCardProps = {
  suppliers: number;
  countries: string[];
  partners: number;
  contacts: number;
  loading: boolean;
};

// "Energy flow"-style card: a 3D solar house in the middle, with the four
// numbers that feed ACSOLAR's work around it. Desktop: corners + connector
// lines. Phone: the house on top, a 2×2 grid below, no lines.
const SupplyFlowCard = ({
  suppliers,
  countries,
  partners,
  contacts,
  loading,
}: SupplyFlowCardProps) => {
  const headingId = useId();
  const reduceMotion = useReducedMotion();
  const show = (n: number) => (loading ? '–' : n);

  const nodes = [
    {
      key: 'suppliers',
      icon: IconSolarPanel2,
      label: 'Furnitorët',
      value: show(suppliers),
      note: 'Prodhuesit',
      position: 'sm:left-5 sm:top-5',
    },
    {
      key: 'countries',
      icon: IconWorld,
      label: 'Shtetet',
      value: show(countries.length),
      note: countries.slice(0, 2).join(', ') || 'Ende asnjë',
      position: 'sm:right-5 sm:top-5',
    },
    {
      key: 'contacts',
      icon: IconAddressBook,
      label: 'Kontaktet',
      value: show(contacts),
      note: 'Stafi i partnerëve',
      position: 'sm:bottom-5 sm:left-5',
    },
    {
      key: 'partners',
      icon: IconHomeBolt,
      label: 'Partnerët',
      value: show(partners),
      note: 'Në gjithë Kosovën',
      position: 'sm:bottom-5 sm:right-5',
    },
  ];

  return (
    <Card component='section' aria-labelledby={headingId}>
      <SectionHeader
        id={headingId}
        title='Zinxhiri i furnizimit'
        order={3}
        size='sm'
      />
      <Box className='relative mt-4 overflow-hidden rounded-2xl bg-[radial-gradient(80%_70%_at_50%_45%,rgb(var(--c-primary-soft))_0%,rgb(var(--c-surface-muted))_70%)] p-4 sm:h-[380px] sm:p-0'>
        {/* Connector lines (desktop): node inner corner → house */}
        <svg
          aria-hidden
          viewBox='0 0 100 100'
          preserveAspectRatio='none'
          className='pointer-events-none absolute inset-0 hidden h-full w-full sm:block'
        >
          {[
            [27, 22, 40, 40],
            [73, 22, 60, 40],
            [27, 78, 40, 64],
            [73, 78, 60, 64],
          ].map(([x1, y1, x2, y2]) => (
            <line
              key={`${x1}-${y1}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke='rgb(var(--c-line-strong))'
              strokeWidth={1.5}
              strokeDasharray='4 4'
              vectorEffect='non-scaling-stroke'
              className='flow-dash'
            />
          ))}
        </svg>

        <Box className='relative h-56 cursor-default sm:absolute sm:inset-y-0 sm:left-[22%] sm:right-[22%] sm:h-auto'>
          <SceneBoundary>
            <Suspense
              fallback={
                <Skeleton
                  className='absolute inset-8 !bg-surface-muted'
                  radius='xl'
                />
              }
            >
              <HouseScene animate={!reduceMotion} />
            </Suspense>
          </SceneBoundary>
        </Box>

        <Box className='mt-3 grid grid-cols-2 gap-3 sm:mt-0 sm:block'>
          {nodes.map(({ key, position, ...node }) => (
            <StatCard
              key={key}
              layout='inline'
              {...node}
              className={`sm:absolute sm:h-auto sm:w-[29%] sm:max-w-[220px] ${position}`}
            />
          ))}
        </Box>
      </Box>
    </Card>
  );
};

export default SupplyFlowCard;
