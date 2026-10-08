import { Text } from '@mantine/core';
import { STOCK_UNIT_LABELS } from '@/config';
import type { StockUnit } from '@/interfaces';

/** "copë" / "m" inside a quantity input, once a product is picked. */
const UnitSuffix = ({ unit }: { unit: StockUnit | undefined }) =>
  unit ? (
    <Text className='pr-2 text-base text-secondary'>
      {STOCK_UNIT_LABELS[unit]}
    </Text>
  ) : null;

export default UnitSuffix;
