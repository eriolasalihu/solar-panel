import { Box } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { cx } from '@/components/common';
import { TONE_CLASSES } from '@/config';
import { ROUTE_PATHS } from '@/routes/paths';
import type { ProfilePayload } from '../../api/employeeProfile';
import { ProfileCard } from '../ui';

/** Puna në platformë: live numbers from the app, nothing typed by hand. */
export const PlatformCard = ({ profile }: { profile: ProfilePayload }) => {
  const { employment: e, header } = profile;
  return (
    <ProfileCard labelledBy='pu-platform'>
      <Box
        component='h2'
        id='pu-platform'
        className='m-0 mb-1.5 text-lg font-bold'
      >
        Puna në platformë
      </Box>
      <Box component='p' className='m-0 mb-4 text-[13px] text-secondary'>
        Drejtpërdrejt nga aplikacioni. Këtu nuk shkruhet asgjë me dorë.
      </Box>
      <Box className='grid grid-cols-3 gap-2.5'>
        {[
          [e.platform.openTasks, 'detyra të hapura'],
          [
            e.platform.projects,
            e.platform.projects === 1 ? 'projekt' : 'projekte',
          ],
          [e.platform.phasesLed, 'faza të udhëhequra'],
        ].map(([n, label]) => (
          <Box key={label} className='rounded-xl bg-surface-muted p-3.5'>
            <Box className='text-2xl font-bold'>{n}</Box>
            <Box className='mt-0.5 text-caption text-secondary'>{label}</Box>
          </Box>
        ))}
      </Box>
      <Box
        component='h3'
        className='mb-2.5 mt-5 text-[13px] font-bold text-secondary'
      >
        Qasja në platformë
      </Box>
      <Box className='flex flex-wrap gap-2 text-[13px] font-semibold'>
        {e.platform.access.map((a) => (
          <Box
            key={a}
            component='span'
            className={cx(
              'rounded-full px-3 py-1.5',
              a === 'Pa llogari' || a === 'Llogari joaktive'
                ? TONE_CLASSES.neutral
                : TONE_CLASSES.primary,
            )}
          >
            {a}
          </Box>
        ))}
      </Box>
      {profile.viewer !== 'finance' && (
        <Link
          to={`${ROUTE_PATHS.COMPANY}?person=${header.id}`}
          className='mt-[18px] inline-flex items-center gap-2 text-body font-semibold text-primary-fg no-underline'
        >
          Shiko detyrat e hapura
          <IconArrowRight size={16} aria-hidden />
        </Link>
      )}
    </ProfileCard>
  );
};
