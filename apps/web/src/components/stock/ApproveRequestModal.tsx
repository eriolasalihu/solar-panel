import { Box, Text } from '@mantine/core';
import { useDecideStockRequest, useStockProducts } from '@/api/queries';
import { FormModal, TagPill } from '@/components/common';
import { toneToMantine } from '@/config';
import type { IStockRequest } from '@/interfaces';
import { formatQuantity } from '@/utils';
import RequestSummaryCard from './RequestSummaryCard';

type ApproveRequestModalProps = {
  /** The request being approved; null keeps the modal closed. */
  request: IStockRequest | null;
  /**
   * 'approve': ✓ (reserve it). 'issue': "U mor" (it left the warehouse,
   * the stock goes down).
   */
  mode?: 'approve' | 'issue';
  onClose: () => void;
};

/**
 * "Mirato kërkesën?" / "Shëno që u mor?": a tap on ✓ or "U mor" never
 * acts by itself. The modal shows what, for whom and which project, and
 * what the warehouse keeps after it; "Po, mirato" reserves it and tells
 * the requester, "Po, u mor" takes it out of the stock.
 */
const ApproveRequestModal = ({
  request,
  mode = 'approve',
  onClose,
}: ApproveRequestModalProps) => {
  const issue = mode === 'issue';
  const decide = useDecideStockRequest();
  const { data: products } = useStockProducts();
  const product = request
    ? products?.find((p) => p.id === request.product.id)
    : undefined;
  const free = product?.free;
  // Approving takes from what is free; taking it out lowers the stock
  // itself (it was already reserved, so "free" stays).
  const inStock = product?.inStock;
  const left =
    request && (issue ? inStock !== undefined : free !== undefined)
      ? (issue ? inStock! : free!) - request.quantity
      : null;
  const unit = request?.product.unit;

  return (
    <FormModal
      opened={Boolean(request)}
      onClose={onClose}
      title={issue ? 'Shëno që u mor?' : 'Mirato kërkesën?'}
      size='md'
      onSubmit={(e) => {
        e.preventDefault();
        if (request) {
          decide.mutate(
            { id: request.id, action: issue ? 'issue' : 'approve' },
            { onSuccess: onClose },
          );
        }
      }}
      submitLabel={issue ? 'Po, u mor' : 'Po, mirato'}
      submitColor={toneToMantine(issue ? 'primary' : 'success')}
      cancelLabel='Jo, kthehu'
      summary={
        request
          ? issue
            ? 'Materiali del nga depoja dhe stoku zbritet. Kjo nuk kthehet mbrapsht.'
            : `Materiali zihet për projektin dhe ${request.requestedBy.fullName} njoftohet.`
          : undefined
      }
      loading={decide.isPending}
    >
      {request && unit && (
        <Box className='flex flex-col gap-4'>
          <RequestSummaryCard request={request} category={product?.category} />
          {left !== null && (
            <Box className='flex flex-wrap items-center gap-2'>
              <TagPill
                label={`Në depo ${formatQuantity((issue ? inStock : free) ?? 0, unit)}`}
                tone='neutral'
              />
              <Text className='text-sm text-secondary'>→</Text>
              <TagPill
                label={
                  issue
                    ? `Pasi të merret mbeten ${formatQuantity(Math.max(left, 0), unit)}`
                    : `Pas miratimit mbeten të lira ${formatQuantity(Math.max(left, 0), unit)}`
                }
                tone={left < 0 ? 'danger' : 'success'}
              />
            </Box>
          )}
        </Box>
      )}
    </FormModal>
  );
};

export default ApproveRequestModal;
