import { Box, Text } from '@mantine/core';
import { useDecideStockRequests } from '@/api/queries';
import { FormModal } from '@/components/common';
import { toneToMantine } from '@/config';
import type { IStockRequest } from '@/interfaces';
import { formatQuantity, projectPlace } from '@/utils';

type BulkDecideModalProps = {
  /** The picked requests; empty keeps the modal closed. */
  requests: IStockRequest[];
  opened: boolean;
  /** 'approve': reserve them all. 'issue': they all left the warehouse. */
  action: 'approve' | 'issue';
  onClose: () => void;
  /** After a save (the picks are cleared). */
  onDone: () => void;
};

/**
 * "Mirato 5 kërkesa?" / "Shëno 3 si të marra?": one confirmation for the
 * picked rows — each one listed (how many of what, who, which project) —
 * then they go one by one, with one message at the end.
 */
const BulkDecideModal = ({
  requests,
  opened,
  action,
  onClose,
  onDone,
}: BulkDecideModalProps) => {
  const decide = useDecideStockRequests();
  const approve = action === 'approve';
  const n = requests.length;

  return (
    <FormModal
      opened={opened && n > 0}
      onClose={onClose}
      size='md'
      title={approve ? `Mirato ${n} kërkesa?` : `Shëno ${n} si të marra?`}
      onSubmit={(e) => {
        e.preventDefault();
        decide.mutate(
          { ids: requests.map((r) => r.id), action },
          { onSettled: onDone },
        );
      }}
      submitLabel={approve ? `Po, mirato ${n}` : `Po, u morën ${n}`}
      submitColor={toneToMantine(approve ? 'success' : 'primary')}
      cancelLabel='Jo, kthehu'
      summary={
        approve
          ? 'Materiali zihet për projektet dhe secili kërkues njoftohet.'
          : 'Materiali del nga depoja dhe stoku zbritet. Kjo nuk kthehet mbrapsht.'
      }
      loading={decide.isPending}
    >
      <Box
        component='ul'
        className='max-h-72 divide-y divide-line overflow-y-auto rounded-xl ring-1 ring-line'
      >
        {requests.map((r) => (
          <Box component='li' key={r.id} className='px-3 py-2'>
            <Text className='text-sm text-default'>
              <span className='font-semibold tabular-nums'>
                {formatQuantity(r.quantity, r.product.unit)}
              </span>{' '}
              {r.product.name}
            </Text>
            <Text className='text-xs text-secondary'>
              {[r.requestedBy.fullName, r.project && projectPlace(r.project)]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </Box>
        ))}
      </Box>
    </FormModal>
  );
};

export default BulkDecideModal;
