import { ActionIcon, Box, Button, UnstyledButton } from '@mantine/core';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useState } from 'react';
import { cx } from '@/components/common';
import type { Absence, LeavePayload } from '../../api/employeeProfile';
import {
  ABSENCE_LABEL,
  ABSENCE_LOOK,
  monthTitle,
} from '../../shared/leaveText';
import { ProfileCard } from '../ui';
import { Open, dayMap } from './calendarDays';
import { MonthGrid } from '.';

const LEGEND = [
  ...(['VJETOR', 'MJEKESOR', 'LEJE', 'PA_PAGESE'] as const).map((k) => ({
    label: ABSENCE_LABEL[k],
    className: ABSENCE_LOOK[k].dot,
  })),
  {
    label: 'Në pritje',
    className:
      'bg-leave-annual-soft border-[1.5px] border-dashed border-leave-annual',
  },
  { label: 'Festë zyrtare', className: 'bg-leave-holiday-dot' },
];

export const Calendar = ({
  leave,
  onEmpty,
  onAbsence,
}: {
  leave: LeavePayload;
  onEmpty: Open | null;
  onAbsence: (a: Absence) => void;
}) => {
  const year = leave.year;
  const todayYear = Number(leave.today.slice(0, 4));
  const [view, setView] = useState<'month' | 'year'>('month');
  const [month, setMonth] = useState(
    year === todayYear ? Number(leave.today.slice(5, 7)) - 1 : 0,
  );
  const days = dayMap(leave);

  return (
    <ProfileCard className='flex-[1.6_1_520px] py-[22px]'>
      <Box className='mb-4 flex flex-wrap items-center justify-between gap-2.5'>
        <Box
          role='radiogroup'
          aria-label='Pamja'
          className='flex rounded-[10px] bg-surface-sunken p-[3px]'
        >
          {(
            [
              ['month', 'Muaji'],
              ['year', 'Viti'],
            ] as const
          ).map(([v, label]) => (
            <UnstyledButton
              key={v}
              role='radio'
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={cx(
                'min-h-[36px] rounded-lg px-3.5 text-[13.5px]',
                view === v
                  ? 'bg-surface font-bold text-primary-fg'
                  : 'font-semibold text-secondary',
              )}
            >
              {label}
            </UnstyledButton>
          ))}
        </Box>
        {view === 'month' ? (
          <Box className='flex items-center gap-1.5'>
            <ActionIcon
              size={44}
              variant='subtle'
              color='neutral'
              aria-label='Muaji i kaluar'
              disabled={month === 0}
              onClick={() => setMonth((m) => m - 1)}
            >
              <IconChevronLeft size={16} />
            </ActionIcon>
            <Box
              component='h3'
              className='m-0 min-w-[150px] text-center text-lg font-bold'
            >
              {monthTitle(year, month)}
            </Box>
            <ActionIcon
              size={44}
              variant='subtle'
              color='neutral'
              aria-label='Muaji tjetër'
              disabled={month === 11}
              onClick={() => setMonth((m) => m + 1)}
            >
              <IconChevronRight size={16} />
            </ActionIcon>
          </Box>
        ) : (
          <Box component='h3' className='m-0 text-lg font-bold'>
            {year}
          </Box>
        )}
        <Button
          size='md'
          variant='default'
          disabled={year !== todayYear}
          onClick={() => {
            setView('month');
            setMonth(Number(leave.today.slice(5, 7)) - 1);
          }}
        >
          Sot
        </Button>
      </Box>

      {view === 'month' ? (
        <MonthGrid
          year={year}
          month={month}
          leave={leave}
          days={days}
          onEmpty={onEmpty}
          onAbsence={onAbsence}
        />
      ) : (
        <Box className='grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-5'>
          {Array.from({ length: 12 }, (_, m) => (
            <Box key={m}>
              <UnstyledButton
                onClick={() => {
                  setMonth(m);
                  setView('month');
                }}
                className='mb-1.5 text-sm font-bold text-default hover:text-primary-fg'
              >
                {monthTitle(year, m)}
              </UnstyledButton>
              <MonthGrid
                mini
                year={year}
                month={m}
                leave={leave}
                days={days}
                onEmpty={null}
                onAbsence={onAbsence}
              />
            </Box>
          ))}
        </Box>
      )}

      <Box className='mt-4 flex flex-wrap gap-x-[22px] gap-y-2 text-[12.5px] text-secondary'>
        {LEGEND.map((l) => (
          <span key={l.label} className='inline-flex items-center gap-[7px]'>
            <span
              aria-hidden
              className={cx('h-3 w-3 rounded-[3px]', l.className)}
            />
            {l.label}
          </span>
        ))}
      </Box>
    </ProfileCard>
  );
};
