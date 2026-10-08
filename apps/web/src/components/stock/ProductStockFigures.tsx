import { Box, Text } from '@mantine/core';
import { IconAlertOctagon } from '@tabler/icons-react';
import {
  STOCK_STATUS_HINTS,
  STOCK_STATUS_LOOKS,
  STOCK_TERMS,
  TONE_CLASSES,
  TONE_TEXT_CLASSES,
} from '@/config';
import type { IStockProduct } from '@/interfaces';
import { formatMinimum, formatQuantity } from '@/utils';

const Fact = ({ label, value }: { label: string; value: string }) => (
  <Text className='text-base text-default'>
    <span className='text-secondary'>{label}: </span>
    <span className='font-semibold tabular-nums'>{value}</span>
  </Text>
);

/**
 * The one number that matters (how much can be taken) in a status banner
 * that says in words what it means, then the other figures as plain text.
 */
const ProductStockFigures = ({ product }: { product: IStockProduct }) => {
  const { unit, status } = product;
  const { label, tone, icon: StatusIcon } = STOCK_STATUS_LOOKS[status];

  return (
    <Box>
      <Box
        className={`flex flex-col gap-3 rounded-2xl p-4 ring-1 sm:flex-row sm:items-center sm:justify-between ${TONE_CLASSES[tone]}`}
      >
        <Box className='flex items-start gap-3'>
          <StatusIcon size={30} className='mt-0.5 shrink-0' aria-hidden />
          <Box>
            <Text className='text-xl font-bold'>{label}</Text>
            <Text className='text-base'>{STOCK_STATUS_HINTS[status]}</Text>
          </Box>
        </Box>
        <Box className='sm:text-right'>
          <Text className='text-base'>{STOCK_TERMS.free}</Text>
          <Text className='text-3xl font-bold leading-tight tabular-nums'>
            {formatQuantity(product.free, unit)}
          </Text>
        </Box>
      </Box>

      <Box className='mt-3 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-6'>
        <Fact
          label={STOCK_TERMS.inStock}
          value={formatQuantity(product.inStock, unit)}
        />
        <Fact
          label={STOCK_TERMS.reserved}
          value={formatQuantity(product.reserved, unit)}
        />
        <Fact
          label={STOCK_TERMS.minQuantity}
          value={formatMinimum(product.minQuantity, unit)}
        />
      </Box>
      {product.damaged > 0 && (
        <Text
          className={`mt-2 flex items-start gap-2 text-base font-semibold ${TONE_TEXT_CLASSES.warning}`}
        >
          <IconAlertOctagon size={22} className='shrink-0' aria-hidden />
          <span>
            {STOCK_TERMS.damaged}:{' '}
            <span className='tabular-nums'>
              {formatQuantity(product.damaged, unit)}
            </span>{' '}
            <span className='font-normal'>
              – presin vendimin, nuk mund të merren.
            </span>
          </span>
        </Text>
      )}
    </Box>
  );
};

export default ProductStockFigures;
