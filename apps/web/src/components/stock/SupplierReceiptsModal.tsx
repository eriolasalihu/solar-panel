import { Box, Modal, Text } from '@mantine/core';
import { TagPill } from '@/components/common';
import type { Tone } from '@/config';
import type {
  IStockProduct,
  ISupplierReceipts,
  ReceiptPlace,
} from '@/interfaces';
import { formatDate, formatQuantity } from '@/utils';

const PLACE: Record<ReceiptPlace, { label: string; tone: Tone }> = {
  depo: { label: 'Në depo', tone: 'primary' },
  objekt: { label: 'Drejt në objekt', tone: 'info' },
  dogane: { label: 'Në doganë', tone: 'warning' },
};

/**
 * One supplier on a product («Furnitorët» → a click): how many pieces came
 * from it, and each arrival (when, how many, through what, where to).
 * For «pa furnitor»: the entries that have no supplier written.
 */
const SupplierReceiptsModal = ({
  product,
  receipts,
  onClose,
}: {
  product: IStockProduct;
  /** null: closed. */
  receipts: ISupplierReceipts | null;
  onClose: () => void;
}) => {
  const name = receipts?.supplier?.name ?? 'Pa furnitor të shënuar';
  return (
    <Modal
      opened={receipts !== null}
      onClose={onClose}
      title={name}
      centered
      size='lg'
    >
      {receipts && (
        <Box className='flex flex-col gap-4'>
          <Box className='rounded-xl bg-surface-muted px-4 py-3'>
            <Text className='text-2xl font-extrabold tabular-nums text-default'>
              {formatQuantity(receipts.total, product.unit)}
            </Text>
            <Text className='text-sm text-secondary'>
              {receipts.supplier
                ? `${product.name} erdhën nga ${receipts.supplier.name}, gjithsej.`
                : `${product.name} që u shtuan pa zgjedhur furnitorin (p.sh. hyrjet e vjetra, sasia fillestare).`}
            </Text>
          </Box>
          <Box component='ul' className='divide-y divide-line'>
            {receipts.entries.map((e, i) => (
              <Box
                component='li'
                key={`${e.date}-${e.source}-${i}`}
                className='flex items-center justify-between gap-3 py-2.5'
              >
                <Box className='min-w-0'>
                  <Text className='truncate text-sm font-semibold text-default'>
                    {e.source}
                  </Text>
                  <Box className='mt-0.5 flex flex-wrap items-center gap-2'>
                    <Text className='text-xs text-secondary'>
                      {formatDate(e.date, 'd MMM yyyy')}
                    </Text>
                    <TagPill
                      label={PLACE[e.place].label}
                      tone={PLACE[e.place].tone}
                    />
                  </Box>
                </Box>
                <Text className='shrink-0 text-sm font-semibold tabular-nums text-default'>
                  {formatQuantity(e.quantity, product.unit)}
                </Text>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Modal>
  );
};

export default SupplierReceiptsModal;
