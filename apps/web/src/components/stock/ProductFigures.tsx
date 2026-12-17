import { Box, Text } from '@mantine/core';
import { useState } from 'react';
import {
  IconBuildingWarehouse,
  IconLock,
  IconTruckDelivery,
} from '@tabler/icons-react';
import { StatCard } from '@/components/common';
import { STOCK_STATUS_LOOKS, STOCK_TERMS } from '@/config';
import { StockStatus, type IStockProduct } from '@/interfaces';
import { formatMinimum, formatQuantity } from '@/utils';
import { ReservationsModal } from '@/components/stock';

/**
 * A product's four numbers as tiles (can be taken, in stock, reserved,
 * coming), then the minimum and any damaged units in one line. The
 * reserved tile opens who holds them (project, when, who asked).
 */
const ProductFigures = ({ product: p }: { product: IStockProduct }) => {
  const { tone, icon } = STOCK_STATUS_LOOKS[p.status];
  const [reservationsOpen, setReservationsOpen] = useState(false);
  return (
    <Box className='flex flex-col gap-3'>
      <Box className='grid grid-cols-2 gap-3 xl:grid-cols-4'>
        <StatCard
          label={STOCK_TERMS.free}
          value={formatQuantity(p.free, p.unit)}
          icon={icon}
          tone={tone}
          highlight={p.status !== StockStatus.OK}
          layout='tile'
        />
        <StatCard
          label={STOCK_TERMS.inStock}
          value={formatQuantity(p.inStock, p.unit)}
          icon={IconBuildingWarehouse}
          tone='primary'
          layout='tile'
        />
        <StatCard
          label={STOCK_TERMS.reserved}
          value={formatQuantity(p.reserved, p.unit)}
          icon={IconLock}
          tone='neutral'
          layout='tile'
          note={p.reserved > 0 ? 'Për cilët projekte ›' : undefined}
          onClick={p.reserved > 0 ? () => setReservationsOpen(true) : undefined}
        />
        <StatCard
          label={STOCK_TERMS.inTransit}
          value={formatQuantity(p.inTransit, p.unit)}
          icon={IconTruckDelivery}
          tone='info'
          layout='tile'
        />
      </Box>

      <Text className='text-sm text-secondary'>
        {STOCK_TERMS.minQuantity}:{' '}
        <span className='font-semibold tabular-nums text-default'>
          {formatMinimum(p.minQuantity, p.unit)}
        </span>
        {p.damaged > 0 && (
          <span className='ml-4 font-semibold text-warning-fg'>
            {STOCK_TERMS.damaged}: {formatQuantity(p.damaged, p.unit)}
          </span>
        )}
      </Text>

      <ReservationsModal
        product={p}
        opened={reservationsOpen}
        onClose={() => setReservationsOpen(false)}
      />
    </Box>
  );
};

export default ProductFigures;
