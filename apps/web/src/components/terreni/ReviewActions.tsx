import { Box, Button, Checkbox } from '@mantine/core';
import { IconArrowBackUp, IconCheck } from '@tabler/icons-react';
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
  /**
   * Desktop inbox ("Terreni" on a computer): small buttons at their own
   * width, side by side, instead of the full-width phone pair.
   */
  inline?: boolean;
};

/**
 * Rroni's two answers to a report: "Prano" (one tap) and "Kthe me
 * shënim" (a tap, then a ready note). Same height, side by side:
 * "Prano" is the filled primary, the return a calm outline, since sending
 * a report back is a normal answer, not an alarm. The 2:3 split and the
 * 16px words keep "Kthe me shënim" whole on a 320px phone. With material
 * lines, a tick sends them to Besi as stock requests on approval.
 */
const ReviewActions = ({
  report,
  onDone,
  compact = false,
  inline = false,
}: ReviewActionsProps) => {
  const approve = useApproveFieldReport();
  const [returning, setReturning] = useState<number | null>(null);
  const [toStock, setToStock] = useState(true);
  const lines = report.needLines.length;
  // The phone pair is rounded a little more, like the rest of the card.
  const radius = inline || compact ? undefined : 'lg';

  const approveButton = (
    <Button
      size={inline ? 'sm' : compact ? 'md' : 'lg'}
      color='success'
      fullWidth={!inline}
      px={inline ? undefined : 'sm'}
      fz={inline ? undefined : 'md'}
      radius={radius}
      leftSection={<IconCheck size={inline ? 16 : 20} aria-hidden />}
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
  );
  const returnButton = (
    <Button
      size={inline ? 'sm' : compact ? 'md' : 'lg'}
      variant='default'
      fullWidth={!inline}
      px={inline ? undefined : 'sm'}
      fz={inline ? undefined : 'md'}
      radius={radius}
      leftSection={<IconArrowBackUp size={inline ? 16 : 18} aria-hidden />}
      disabled={approve.isPending}
      onClick={() => setReturning(report.id)}
    >
      {FIELD_TEXT.returnWithNote}
    </Button>
  );

  return (
    <Box className={inline ? 'flex flex-col gap-2' : 'flex flex-col gap-3'}>
      {lines > 0 && (
        <Checkbox
          size={inline ? 'sm' : 'md'}
          checked={toStock}
          onChange={(e) => setToStock(e.currentTarget.checked)}
          label={`Dërgo ${pluralize(lines, 'kërkesën', 'kërkesat')} për material te Besi`}
        />
      )}
      <Box
        className={
          inline
            ? 'flex flex-wrap items-center gap-2'
            : 'grid grid-cols-[2fr_3fr] gap-2'
        }
      >
        {approveButton}
        {returnButton}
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
