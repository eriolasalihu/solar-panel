import { Box } from '@mantine/core';
import { num } from '../model/customsText';
import type { Quantities } from '../model/types';

interface QuantityBarProps {
  quantities: Quantities;
}

/** A thin bar: the reserved part amber, the free part navy. */
const QuantityBar = ({ quantities }: QuantityBarProps) => {
  const { inCustoms, reserved, free } = quantities;
  const share = (part: number) =>
    inCustoms > 0 ? `${(Math.min(part, inCustoms) / inCustoms) * 100}%` : '0%';
  return (
    <Box
      role='img'
      aria-label={`${num(reserved)} të rezervuara, ${num(free)} të lira`}
      className='mt-1.5 flex h-1.5 w-full max-w-[124px] overflow-hidden rounded-full bg-line'
    >
      <Box
        className='h-full bg-warning-solid'
        style={{ width: share(reserved) }}
      />
      <Box className='h-full bg-primary' style={{ width: share(free) }} />
    </Box>
  );
};

export default QuantityBar;
