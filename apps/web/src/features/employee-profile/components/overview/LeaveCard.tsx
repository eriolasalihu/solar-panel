import { Box } from '@mantine/core';
import { IconArrowRight, IconBeach } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { cx } from '@/components/common';
import type { ProfilePayload } from '../../api/employeeProfile';
import { profilePath } from '../../routes';
import { daysText, formatNumber } from '../../shared/leaveText';
import { CardTitle, ProfileCard } from '../ui';

const RING_R = 58;

const RING_C = 2 * Math.PI * RING_R;

/** The ring: annual days used (blue arc) out of the year's total. */
const LeaveRing = ({
  used,
  left,
  total,
}: {
  used: number;
  left: number;
  total: number;
}) => {
  const share = total > 0 ? Math.min(1, used / total) : 0;
  return (
    <Box className='relative h-[140px] w-[140px] flex-none'>
      <svg
        role='img'
        aria-label={`${formatNumber(used)} nga ${formatNumber(total)} ditë pushim vjetor të përdorura`}
        width='140'
        height='140'
        viewBox='0 0 140 140'
      >
        <circle
          cx='70'
          cy='70'
          r={RING_R}
          fill='none'
          strokeWidth='12'
          className='stroke-leave-ring'
        />
        {share > 0 && (
          <circle
            cx='70'
            cy='70'
            r={RING_R}
            fill='none'
            strokeWidth='12'
            strokeLinecap='round'
            strokeDasharray={`${(share * RING_C).toFixed(1)} ${RING_C.toFixed(1)}`}
            transform='rotate(-90 70 70)'
            className='stroke-leave-annual'
          />
        )}
      </svg>
      <Box className='absolute inset-0 flex flex-col items-center justify-center'>
        <span className='text-[34px] font-bold leading-none text-default'>
          {formatNumber(left)}
        </span>
        <span className='mt-1 text-[12.5px] text-secondary'>
          ditë të mbetura
        </span>
      </Box>
    </Box>
  );
};

export const LeaveCard = ({ profile }: { profile: ProfilePayload }) => {
  const l = profile.overview!.leave!;
  const row = (dot: string, label: string, value: number) => (
    <Box className='flex justify-between'>
      <span className='inline-flex items-center gap-2 text-secondary'>
        <span aria-hidden className={cx('h-2 w-2 rounded-full', dot)} />
        {label}
      </span>
      <span className='font-semibold'>{daysText(value)}</span>
    </Box>
  );
  const tile = (label: string, value: string) => (
    <Box className='rounded-xl bg-surface-muted px-3.5 py-3'>
      <Box className='text-[12.5px] text-secondary'>{label}</Box>
      <Box className='mt-1 text-[15px] font-bold text-default'>{value}</Box>
    </Box>
  );
  return (
    <ProfileCard labelledBy='ov-leave'>
      <CardTitle
        id='ov-leave'
        title='Pushimet dhe mungesat'
        icon={IconBeach}
        className='mb-[18px]'
        action={
          <Box
            component='span'
            className='rounded-lg bg-surface-sunken px-2.5 py-1 text-[13px] font-semibold text-secondary'
          >
            {l.year}
          </Box>
        }
      />
      <Box className='flex flex-wrap items-center gap-x-9 gap-y-6'>
        <LeaveRing used={l.used} left={l.left} total={l.total} />
        <Box className='flex flex-[1_1_200px] flex-col gap-2.5 text-body'>
          <span className='font-bold'>Pushimi vjetor</span>
          {row('bg-leave-annual', 'Të përdorura', l.used)}
          {row('bg-leave-left', 'Të mbetura', l.left)}
          <Box className='flex justify-between border-t border-line pt-2.5'>
            <span className='text-secondary'>Gjithsej</span>
            <span className='font-semibold'>{daysText(l.total)}</span>
          </Box>
        </Box>
      </Box>
      <Box className='mt-5 grid grid-cols-3 gap-2.5'>
        {tile('Mjekësor', `${l.sick.used} nga ${l.sick.of}`)}
        {tile('Leje personale', daysText(l.leje))}
        {tile('Pa pagesë', daysText(l.unpaid))}
      </Box>
      <Link
        to={profilePath(profile.header.id, 'pushimet')}
        className='mt-[18px] inline-flex min-h-[44px] items-center gap-2 text-body font-semibold text-primary-fg no-underline hover:text-navy-fg'
      >
        Hap kalendarin e mungesave
        <IconArrowRight size={16} aria-hidden />
      </Link>
    </ProfileCard>
  );
};
