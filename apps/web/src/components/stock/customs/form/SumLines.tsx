import { Box, Text } from '@mantine/core';

interface Line {
  label: string;
  value: string;
}

interface SumLinesProps {
  lines: Line[];
  total: Line;
}

/** The customs sum: its lines, then the total under a rule. */
const SumLines = ({ lines, total }: SumLinesProps) => (
  <Box component='dl' className='m-0 flex flex-col gap-1.5'>
    {lines.map((line) => (
      <Box
        key={line.label}
        className='flex items-baseline justify-between gap-3'
      >
        <Text component='dt' className='text-sub text-secondary'>
          {line.label}
        </Text>
        <Text
          component='dd'
          className='m-0 text-sub font-bold tabular-nums text-default'
        >
          {line.value}
        </Text>
      </Box>
    ))}
    <Box className='mt-1 flex items-baseline justify-between gap-3 border-t border-line pt-2'>
      <Text component='dt' className='text-sub font-bold text-default'>
        {total.label}
      </Text>
      <Text
        component='dd'
        className='m-0 text-lead font-extrabold tabular-nums text-default'
      >
        {total.value}
      </Text>
    </Box>
  </Box>
);

export default SumLines;
