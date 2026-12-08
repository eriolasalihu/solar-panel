import { Box, Button, FileInput, Textarea } from '@mantine/core';
import { IconCheck, IconPaperclip, IconX } from '@tabler/icons-react';
import { useState } from 'react';
import { cx, Sheet, SheetFooter } from '@/components/common';
import { TONE_CLASSES } from '@/config';
import type { Absence, LeavePayload } from '../../api/employeeProfile';
import { useAddPaper, useCancelAbsence, useDecideAbsence } from '../../queries';
import {
  ABSENCE_LABEL,
  daysText,
  LEJE_LABEL,
  rangeText,
  STATE_LABEL,
  STATE_TONE,
} from '../../shared/leaveText';
import { longDay } from '../../shared/profileText';
import { FileTile } from '../ui';
import { PAPER_ACCEPT } from '../../shared/form';

export const AbsenceSheet = ({
  absence,
  leave,
  onClose,
}: {
  absence: Absence | null;
  leave: LeavePayload;
  onClose: () => void;
}) => {
  const [note, setNote] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [paper, setPaper] = useState<File | null>(null);
  const cancel = useCancelAbsence();
  const decide = useDecideAbsence();
  const addPaper = useAddPaper();
  const close = () => {
    setNote('');
    setCancelling(false);
    setPaper(null);
    onClose();
  };
  if (!absence) return null;
  const a = absence;
  const live = a.state === 'KERKUAR' || a.state === 'APROVUAR';
  const mayCancel =
    live &&
    (leave.can.decide || (leave.can.cancelOwn && a.fromOn > leave.today));
  const mayPaper =
    a.kind === 'MJEKESOR' &&
    a.state !== 'ANULUAR' &&
    (leave.can.decide || leave.can.cancelOwn);
  const row = (label: string, value: string | null) =>
    value && (
      <Box className='flex gap-4 border-b border-line py-2.5 text-body'>
        <span className='w-[130px] shrink-0 text-secondary'>{label}</span>
        <span className='font-semibold'>{value}</span>
      </Box>
    );

  return (
    <Sheet opened onClose={close} title={ABSENCE_LABEL[a.kind]} size='md'>
      <Box className='mb-3 flex flex-wrap items-center gap-2'>
        <span
          className={cx(
            'rounded-md px-[9px] py-1 text-xs font-bold',
            TONE_CLASSES[STATE_TONE[a.state]],
          )}
        >
          {STATE_LABEL[a.state]}
        </span>
        <span className='text-sm text-secondary'>
          {rangeText(a.fromOn, a.toOn, true)} · {daysText(a.workingDays)} pune
        </span>
      </Box>
      {row('Arsyeja', a.lejeReason ? LEJE_LABEL[a.lejeReason] : null)}
      {row('E kërkoi', a.requestedBy)}
      {row(
        a.state === 'REFUZUAR' ? 'E refuzoi' : 'E aprovoi',
        a.decidedBy &&
          `${a.decidedBy}${a.decidedAt ? ` · ${longDay(a.decidedAt.slice(0, 10))}` : ''}`,
      )}
      {row('E mbulon', a.coveredBy?.fullName ?? null)}
      {row('Shënim', a.note)}
      {a.cancelled &&
        row(
          'U anulua',
          [a.cancelled.by, a.cancelled.note].filter(Boolean).join(' · '),
        )}
      {a.document && (
        <FileTile document={a.document} title='Raporti i mjekut' />
      )}
      {!a.document && a.hasPaper && (
        <Box className='mt-2 text-sm text-secondary'>
          Raporti i mjekut është ngarkuar.
        </Box>
      )}

      {mayPaper && !a.hasPaper && (
        <Box className='mt-4 flex items-end gap-2'>
          <FileInput
            className='flex-1'
            label='Raporti i mjekut'
            placeholder='Zgjidh skedarin'
            leftSection={<IconPaperclip size={16} aria-hidden />}
            accept={PAPER_ACCEPT}
            clearable
            value={paper}
            onChange={setPaper}
          />
          <Button
            size='md'
            variant='default'
            disabled={!paper}
            loading={addPaper.isPending}
            onClick={() =>
              paper &&
              addPaper.mutate(
                { id: a.id, file: paper },
                { onSuccess: () => setPaper(null) },
              )
            }
          >
            Ngarko
          </Button>
        </Box>
      )}

      {cancelling && (
        <Textarea
          className='mt-4'
          label='Pse anulohet?'
          required
          autosize
          minRows={2}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
          data-autofocus
        />
      )}

      <SheetFooter>
        {mayCancel &&
          (cancelling ? (
            <Button
              size='md'
              color='danger'
              disabled={note.trim().length < 3}
              loading={cancel.isPending}
              onClick={() =>
                cancel.mutate(
                  { id: a.id, note: note.trim() },
                  { onSuccess: close },
                )
              }
            >
              Anulo mungesën
            </Button>
          ) : (
            <Button
              size='md'
              variant='default'
              onClick={() => setCancelling(true)}
            >
              Anulo
            </Button>
          ))}
        {a.state === 'KERKUAR' && leave.can.decide && !cancelling && (
          <>
            <Button
              size='md'
              variant='default'
              leftSection={<IconX size={16} aria-hidden />}
              loading={decide.isPending && decide.variables?.approve === false}
              onClick={() =>
                decide.mutate(
                  { id: a.id, approve: false },
                  { onSuccess: close },
                )
              }
            >
              Refuzo
            </Button>
            <Button
              size='md'
              color='navy'
              leftSection={<IconCheck size={16} aria-hidden />}
              loading={decide.isPending && decide.variables?.approve === true}
              onClick={() =>
                decide.mutate({ id: a.id, approve: true }, { onSuccess: close })
              }
            >
              Aprovo
            </Button>
          </>
        )}
        {!(a.state === 'KERKUAR' && leave.can.decide) && !cancelling && (
          <Button size='md' variant='default' onClick={close}>
            Mbyll
          </Button>
        )}
      </SheetFooter>
    </Sheet>
  );
};
