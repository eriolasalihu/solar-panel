import { Box, Button, Textarea, Text, UnstyledButton } from '@mantine/core';
import { IconArrowBackUp } from '@tabler/icons-react';
import { useState } from 'react';
import { useReturnFieldReport } from '@/api/queries';
import { Sheet, SheetFooter } from '@/components/common';
import { FIELD_TEXT } from '@/config';

/** What most often is missing; a tap sends the report back with it. */
const QUICK_NOTES = [
  'Mungojnë fotot',
  'Mungon matja',
  'Numrat nuk përputhen me planin',
  'Mungon blloku / rreshti',
  'Mungon foto e kanalit para mbulimit',
];

type ReturnNoteModalProps = {
  /** The report to send back; null keeps it closed. */
  reportId: number | null;
  onClose: () => void;
  onDone?: () => void;
};

/**
 * "Kthe me shënim": a tap on a ready note sends the report back at once
 * (the second tap); or write one and send it.
 */
const ReturnNoteModal = ({
  reportId,
  onClose,
  onDone,
}: ReturnNoteModalProps) => {
  const [note, setNote] = useState('');
  const send = useReturnFieldReport();

  const submit = (text: string) => {
    if (reportId === null || !text.trim()) return;
    send.mutate(
      { id: reportId, note: text.trim() },
      {
        onSuccess: () => {
          setNote('');
          onClose();
          onDone?.();
        },
      },
    );
  };

  return (
    <Sheet
      opened={reportId !== null}
      onClose={onClose}
      title={FIELD_TEXT.returnWithNote}
      size='md'
    >
      <Text className='mb-3 text-base text-secondary'>
        Prek atë që mungon — raporti kthehet menjëherë te ekipi.
      </Text>
      <Box className='flex flex-col gap-2'>
        {QUICK_NOTES.map((q) => (
          <UnstyledButton
            key={q}
            disabled={send.isPending}
            onClick={() => submit(q)}
            className='flex min-h-[52px] items-center gap-3 rounded-xl bg-surface-muted px-4 text-left text-base font-semibold text-default ring-1 ring-line transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60'
          >
            <IconArrowBackUp
              size={20}
              aria-hidden
              className='shrink-0 text-danger-fg'
            />
            {q}
          </UnstyledButton>
        ))}
      </Box>
      <Textarea
        mt='lg'
        label='Ose shkruaj shënimin'
        placeholder='p.sh. Mungon foto e rreshtit 12 para mbulimit'
        autosize
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
      <SheetFooter>
        <Button
          size='lg'
          fullWidth
          color='danger'
          disabled={!note.trim()}
          loading={send.isPending}
          leftSection={<IconArrowBackUp size={20} aria-hidden />}
          onClick={() => submit(note)}
        >
          Kthe te ekipi
        </Button>
      </SheetFooter>
    </Sheet>
  );
};

export default ReturnNoteModal;
