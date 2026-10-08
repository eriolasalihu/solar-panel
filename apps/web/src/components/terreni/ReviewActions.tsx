import { Box, Button, Checkbox } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { useState } from 'react';
import { useApproveFieldReport } from '@/api/queries';
import { FIELD_TEXT } from '@/config';
import type { FieldReport } from '@/interfaces';
import { pluralize } from '@/utils';
import ReturnNoteModal from './ReturnNoteModal';

type ReviewActionsProps = {
  report: FieldReport;
  /** After an approval or a return (e.g. close the drawer). */
  onDone?: () => void;
  /** Smaller buttons side by side (desktop drawer, overview). */
  compact?: boolean;
};

/**
 * Rroni's two answers to a report: "Prano" (one tap) and "Kthe me
 * shënim" (a tap, then a ready note). With material lines, a tick sends
 * them to Besi as stock requests on approval.
 */
const ReviewActions = ({
  report,
  onDone,
  compact = false,
}: ReviewActionsProps) => {
  const approve = useApproveFieldReport();
  const [returning, setReturning] = useState<number | null>(null);
  const [toStock, setToStock] = useState(true);
  const lines = report.needLines.length;

  return (
    <Box className='flex flex-col gap-3'>
      {lines > 0 && (
        <Checkbox
          size='md'
          checked={toStock}
          onChange={(e) => setToStock(e.currentTarget.checked)}
          label={`Dërgo ${pluralize(lines, 'kërkesën', 'kërkesat')} për material te Besi`}
        />
      )}
      <Box className='grid grid-cols-[auto_1fr] gap-2'>
        <Button
          size={compact ? 'md' : 'lg'}
          color='success'
          leftSection={<IconCheck size={20} aria-hidden />}
          loading={approve.isPending}
          onClick={() =>
            approve.mutate(
              { id: report.id, createStockRequests: lines > 0 && toStock },
              { onSuccess: () => onDone?.() },
            )
          }
        >
          {FIELD_TEXT.approve}
        </Button>
        <Button
          size={compact ? 'md' : 'lg'}
          variant='default'
          px='sm'
          className='text-danger-fg'

          disabled={approve.isPending}
          onClick={() => setReturning(report.id)}
        >
          {FIELD_TEXT.returnWithNote}
        </Button>
      </Box>
      <ReturnNoteModal
        reportId={returning}
        onClose={() => setReturning(null)}
        onDone={onDone}
      />
    </Box>
  );
};

export default ReviewActions;
