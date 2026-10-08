import { Box, Text } from '@mantine/core';
import type { ReactNode } from 'react';

type DetailRowsProps = {
  title: string;
  rows: { label: string; value: ReactNode }[];
  /** Shown when there are no rows. */
  empty?: string;
};

/** Label/value facts under a small heading (a product's specs, a project's details), split by dashed lines. */
const DetailRows = ({ title, rows, empty }: DetailRowsProps) => (
  <Box className='min-w-0'>
    <Text className='mb-2 text-base font-semibold text-default'>{title}</Text>
    {rows.length === 0 ? (
      <Text className='text-base text-secondary'>{empty}</Text>
    ) : (
      <Box component='dl' className='text-base'>
        {rows.map((row, i) => (
          <Box
            key={`${row.label}-${i}`}
            className='flex items-baseline justify-between gap-4 border-b border-dashed border-line py-2 last:border-b-0'
          >
            <Text component='dt' className='shrink-0 text-base text-secondary'>
              {row.label}
            </Text>
            <Text
              component='dd'
              className='min-w-0 text-right text-base font-medium text-default'
            >
              {row.value}
            </Text>
          </Box>
        ))}
      </Box>
    )}
  </Box>
);

export default DetailRows;
