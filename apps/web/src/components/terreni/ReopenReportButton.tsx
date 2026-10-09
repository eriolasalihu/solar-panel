import { Box, Button, Text, Textarea } from '@mantine/core';
import { IconLockOpen } from '@tabler/icons-react';
import { useState } from 'react';
import { useReopenFieldReport } from '@/api/queries';
import { ConfirmModal } from '@/components/common';
import { FieldReportStatus, UserKind, type FieldReport } from '@/interfaces';
import { useAuthStore } from '@/stores';

type ReopenReportButtonProps = {
  report: FieldReport;
  /** Admin size (the desktop review detail). */
  compact?: boolean;
  /** After the report is reopened (e.g. close the drawer). */
  onDone?: () => void;
};

/**
 * "Rihap raportin": staff only, on an APPROVED report. Asks why (the
 * reason is the confirmation and becomes the note the reporter reads),
 * then the report is RETURNED so its author can fix it and send it again.
 * What the approval already did (stock requests, phase start) stays.
 * Renders nothing for anyone else.
 */
const ReopenReportButton = ({
  report,
  compact = false,
  onDone,
}: ReopenReportButtonProps) => {
  const kind = useAuthStore((s) => s.user?.kind);
  const reopen = useReopenFieldReport();
  const [opened, setOpened] = useState(false);
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);

  // Field workers never reopen; an older session without `kind` is staff.
  const staff = kind !== UserKind.FIELD_WORKER;
  if (!staff || report.status !== FieldReportStatus.APPROVED) {
    return null;
  }

  const close = () => {
    setOpened(false);
    setTried(false);
  };

  const submit = () => {
    setTried(true);
    const text = reason.trim();
    if (!text) return;
    reopen.mutate(
      { id: report.id, reason: text },
      {
        onSuccess: () => {
          setReason('');
          close();
          onDone?.();
        },
      },
    );
  };

  return (
    <>
      <Button
        size={compact ? 'sm' : 'md'}
        variant='default'
        leftSection={<IconLockOpen size={compact ? 16 : 18} aria-hidden />}
        onClick={() => setOpened(true)}
      >
        Rihap raportin
      </Button>
      <ConfirmModal
        opened={opened}
        onClose={close}
        onConfirm={submit}
        title='Rihap raportin'
        tone='warning'
        confirmLabel='Rihap raportin'
        loading={reopen.isPending}
        message={
          <Box className='flex flex-col gap-3'>
            <Text className='text-base'>
              Raporti kthehet te {report.submittedBy.fullName} me shënimin tuaj,
              që ta rregullojë dhe ta dërgojë përsëri. Kërkesat për material që
              u bënë mbeten.
            </Text>
            <Textarea
              label='Pse e rihapni?'
              placeholder='p.sh. Numri i shtyllave nuk përputhet me planin'
              required
              autosize
              minRows={2}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.currentTarget.value)}
              error={tried && !reason.trim() ? 'Shkruani arsyen.' : undefined}
            />
          </Box>
        }
      />
    </>
  );
};

export default ReopenReportButton;
