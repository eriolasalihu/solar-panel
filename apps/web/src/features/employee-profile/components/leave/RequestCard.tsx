import { Box, Button } from '@mantine/core';
import { IconCheck, IconX } from '@tabler/icons-react';
import { cx } from '@/components/common';
import { TONE_CLASSES } from '@/config';
import type { Absence, LeavePayload } from '../../api/employeeProfile';
import { useDecideAbsence } from '../../queries';
import {
  ABSENCE_LABEL,
  daysText,
  rangeText,
  STATE_LABEL,
  STATE_TONE,
} from '../../shared/leaveText';
import { longDay } from '../../shared/profileText';
import { checkLines } from '../../shared/checkLines';
import { ProfileCard } from '../ui';
import { CheckList } from '.';

export const RequestCard = ({
  request,
  leave,
  decided,
  onDecided,
}: {
  request: Absence & { checks?: LeavePayload['requests'][number]['checks'] };
  leave: LeavePayload;
  decided: boolean;
  onDecided: (id: number) => void;
}) => {
  const decide = useDecideAbsence();
  const r = request;
  const lines = r.checks ? checkLines(r.kind, r.checks) : [];
  if (r.coveredBy) {
    lines.push({
      ok: true,
      text: (
        <>
          E mbulon <b>{r.coveredBy.fullName}</b>.
        </>
      ),
    });
  }
  const asked = r.requestedAt.slice(0, 10);
  const ahead = Math.round(
    (Date.parse(`${r.fromOn}T00:00:00Z`) - Date.parse(`${asked}T00:00:00Z`)) /
      86_400_000,
  );
  const send = (approve: boolean) =>
    decide.mutate({ id: r.id, approve }, { onSuccess: () => onDecided(r.id) });
  return (
    <ProfileCard className='py-[22px]' labelledBy={`req-${r.id}`}>
      <Box className='mb-3 flex items-center justify-between gap-2.5'>
        <Box
          component='h2'
          id={`req-${r.id}`}
          className='m-0 text-lg font-bold'
        >
          Kërkesë për pushim
        </Box>
        <span
          className={cx(
            'rounded-md px-[9px] py-1 text-xs font-bold',
            TONE_CLASSES[STATE_TONE[r.state]],
          )}
        >
          {STATE_LABEL[r.state]}
        </span>
      </Box>
      <Box className='text-[15px] font-bold'>
        {ABSENCE_LABEL[r.kind]} · {rangeText(r.fromOn, r.toOn)}
      </Box>
      <Box className='mt-1 text-[13.5px] text-secondary'>
        {daysText(r.workingDays)} pune · kërkuar{' '}
        {ahead >= 0 ? `${ahead} ditë përpara` : `më ${longDay(asked)}`}
        {r.note ? ` · ${r.note}` : ''}
      </Box>
      {!decided && lines.length > 0 && (
        <CheckList lines={lines} className='mt-3.5' />
      )}
      {!decided && leave.can.decide && (
        <Box className='mt-4 grid grid-cols-2 gap-2.5'>
          <Button
            size='md'
            variant='default'
            leftSection={<IconX size={16} aria-hidden />}
            loading={decide.isPending && decide.variables?.approve === false}
            onClick={() => send(false)}
          >
            Refuzo
          </Button>
          <Button
            size='md'
            color='navy'
            leftSection={<IconCheck size={16} aria-hidden />}
            loading={decide.isPending && decide.variables?.approve === true}
            onClick={() => send(true)}
          >
            Aprovo
          </Button>
        </Box>
      )}
      {decided && r.decidedBy && (
        <Box className='mt-2.5 text-[13px] text-secondary'>
          {r.state === 'APROVUAR' ? 'Aprovoi' : 'Refuzoi'} {r.decidedBy}
          {r.decidedAt ? ` · ${longDay(r.decidedAt.slice(0, 10))}` : ''}.
          Punonjësi u njoftua.
        </Box>
      )}
    </ProfileCard>
  );
};
