import { Box } from '@mantine/core';
import type { IShipmentLine } from '@/interfaces';
import { formatQuantity } from '@/utils';

/** "360 copë – Panel JA Solar 550 W", one line per product. */
const ShipmentLines = ({ lines }: { lines: IShipmentLine[] }) => (
  <Box
    component='ul'
    className='flex list-disc flex-col gap-1 pl-5 text-base text-default'
  >
    {lines.map((line) => (
      <li key={line.id}>
        <span className='font-semibold tabular-nums'>
          {formatQuantity(line.quantity, line.product.unit)}
        </span>{' '}
        – {line.product.name}
      </li>
    ))}
  </Box>
);

export default ShipmentLines;
