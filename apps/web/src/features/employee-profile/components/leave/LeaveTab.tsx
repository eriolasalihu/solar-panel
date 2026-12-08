import { ActionIcon, Box, Button, Skeleton } from '@mantine/core';
import {
  IconCalendarEvent,
  IconChevronLeft,
  IconChevronRight,
  IconPencil,
  IconPlus,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Callout } from '@/components/common';
import type { Absence, LeavePayload } from '../../api/employeeProfile';
import { useLeave } from '../../queries';
import { daysText } from '../../shared/leaveText';
import { longDay } from '../../shared/profileText';
import { ProfileCard } from '../ui';
import { Counters, Calendar, RequestCard, History } from '.';

// Board 4, "Pushimet dhe mungesat": the counters with the year switcher,
// the calendar (Muaji / Viti), the open request with its three checks and
// Refuzo / Aprovo, and Historiku. Every number comes from the API's engine.

export const LeaveTab = ({
  employeeId,
  onAdd,
  onAbsence,
  onEntitlement,
  onHolidays,
}: {
  employeeId: number;
  /** Shto mungesë / Kërko pushim, from a date (null: no right). */
  onAdd: ((from: string | null, leave: LeavePayload) => void) | null;
  onAbsence: (a: Absence, leave: LeavePayload) => void;
  onEntitlement: (leave: LeavePayload) => void;
  onHolidays: (year: number) => void;
}) => {
  const [year, setYear] = useState<number | undefined>(undefined);
  const { data: leave, isLoading, isError } = useLeave(employeeId, year);
  const [decidedIds, setDecidedIds] = useState<number[]>([]);

  if (isLoading) {
    return (
      <Box className='flex flex-col gap-5'>
        <Skeleton height={150} radius='lg' />
        <Skeleton height={460} radius='lg' />
      </Box>
    );
  }
  if (isError || !leave) {
    return (
      <Callout tone='danger' role='alert' title='Pushimet nuk u hapën'>
        Rifreskoni faqen.
      </Callout>
    );
  }

  const add = onAdd && (leave.can.decide || leave.can.ask) ? onAdd : null;
  const open = (a: Absence) => onAbsence(a, leave);
  // Requests decided here stay on screen with their decided line (board 4).
  const shown = [
    ...leave.requests,
    ...leave.absences.filter(
      (a) => decidedIds.includes(a.id) && a.state !== 'KERKUAR',
    ),
  ];

  return (
    <Box className='flex flex-col gap-5'>
      <ProfileCard className='px-6 py-5'>
        <Box className='flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4'>
          <Box component='h2' className='m-0 text-lg font-bold'>
            Pushimet dhe mungesat
          </Box>
          <Box className='flex flex-wrap items-center gap-2.5'>
            <Box className='flex h-11 items-center gap-1 rounded-xl border border-control-line px-1'>
              <ActionIcon
                size={40}
                variant='subtle'
                color='neutral'
                aria-label='Viti i kaluar'
                onClick={() => setYear(leave.year - 1)}
              >
                <IconChevronLeft size={16} />
              </ActionIcon>
              <span className='px-1.5 text-[15px] font-bold'>{leave.year}</span>
              <ActionIcon
                size={40}
                variant='subtle'
                color='neutral'
                aria-label='Viti tjetër'
                onClick={() => setYear(leave.year + 1)}
              >
                <IconChevronRight size={16} />
              </ActionIcon>
            </Box>
            {leave.can.decide && (
              <>
                <Button
                  size='md'
                  variant='default'
                  leftSection={<IconCalendarEvent size={16} aria-hidden />}
                  onClick={() => onHolidays(leave.year)}
                >
                  Festat
                </Button>
                <Button
                  size='md'
                  variant='default'
                  leftSection={<IconPencil size={16} aria-hidden />}
                  onClick={() => onEntitlement(leave)}
                >
                  Ditët e vitit
                </Button>
              </>
            )}
            {add && (
              <Button
                size='md'
                color='navy'
                leftSection={<IconPlus size={16} aria-hidden />}
                onClick={() => add(null, leave)}
              >
                {leave.can.decide ? 'Shto mungesë' : 'Kërko pushim'}
              </Button>
            )}
          </Box>
        </Box>
        <Counters leave={leave} />
        {leave.balance.annual.carry.carriedIn > 0 && (
          <Box className='mt-3 text-[12.5px] text-secondary'>
            Përfshin {daysText(leave.balance.annual.carry.carriedIn)} nga{' '}
            {leave.year - 1}
            {leave.balance.annual.carry.past
              ? `; ${daysText(leave.balance.annual.carry.dropped)} ranë pas ${longDay(leave.balance.annual.carry.deadline)}.`
              : `, që duhen marrë deri më ${longDay(leave.balance.annual.carry.deadline)}.`}
          </Box>
        )}
      </ProfileCard>

      <Box className='flex flex-wrap items-start gap-5'>
        <Calendar
          key={leave.year}
          leave={leave}
          onEmpty={add ? (d) => add(d, leave) : null}
          onAbsence={open}
        />
        <Box className='flex min-w-0 flex-[1_1_340px] flex-col gap-5'>
          {shown.map((r) => (
            <RequestCard
              key={r.id}
              request={r}
              leave={leave}
              decided={r.state !== 'KERKUAR'}
              onDecided={(id) => setDecidedIds((x) => [...x, id])}
            />
          ))}
          <History leave={leave} onAbsence={open} />
        </Box>
      </Box>
    </Box>
  );
};
