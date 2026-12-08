import { Box, UnstyledButton } from '@mantine/core';
import { cx } from '@/components/common';
import type { Absence, LeavePayload } from '../../api/employeeProfile';
import {
  ABSENCE_LABEL,
  ABSENCE_LOOK,
  daysText,
  rangeText,
  STATE_LABEL,
} from '../../shared/leaveText';
import { ProfileCard } from '../ui';

export const History = ({
  leave,
  onAbsence,
}: {
  leave: LeavePayload;
  onAbsence: (a: Absence) => void;
}) => {
  const rows = leave.absences;
  const counted = rows.filter((a) => a.state === 'APROVUAR');
  const total = counted.reduce(
    (n, a) => n + a.days.filter((d) => d.startsWith(String(leave.year))).length,
    0,
  );
  return (
    <ProfileCard className='pb-2.5 pt-[22px]' labelledBy='leave-history'>
      <Box className='mb-2 flex items-center justify-between gap-2.5'>
        <Box
          component='h2'
          id='leave-history'
          className='m-0 text-lg font-bold'
        >
          Historiku {leave.year}
        </Box>
        <span className='text-[13px] font-semibold text-secondary'>
          {counted.length} {counted.length === 1 ? 'mungesë' : 'mungesa'} ·{' '}
          {daysText(total)}
        </span>
      </Box>
      {rows.length === 0 && (
        <Box className='border-t border-line py-4 text-body text-secondary'>
          Asnjë mungesë këtë vit.
        </Box>
      )}
      {rows.map((a) => {
        const off = a.state === 'REFUZUAR' || a.state === 'ANULUAR';
        return (
          <UnstyledButton
            key={a.id}
            onClick={() => onAbsence(a)}
            className='flex w-full items-center gap-3 border-t border-line py-[13px] text-left hover:bg-surface-hover'
          >
            <span
              aria-hidden
              className={cx(
                'h-2.5 w-2.5 flex-none rounded-[3px]',
                ABSENCE_LOOK[a.kind].dot,
                off && 'opacity-40',
              )}
            />
            <span className='flex flex-1 flex-col gap-0.5'>
              <span
                className={cx(
                  'text-[14.5px] font-semibold',
                  off && 'text-secondary line-through',
                )}
              >
                {ABSENCE_LABEL[a.kind]}
              </span>
              <span className='text-[13px] text-secondary'>
                {rangeText(a.fromOn, a.toOn)}
                {a.state !== 'APROVUAR' &&
                  ` · ${STATE_LABEL[a.state].toLowerCase()}`}
              </span>
            </span>
            <span className='text-[14.5px] font-bold'>
              {daysText(a.workingDays)}
            </span>
          </UnstyledButton>
        );
      })}
    </ProfileCard>
  );
};
