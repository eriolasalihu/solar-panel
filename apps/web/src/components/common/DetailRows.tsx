import { Box, Text } from '@mantine/core';
import type { ReactNode } from 'react';

type DetailRowsProps = {
  title: string;
  rows: { label: string; value: ReactNode }[];
  /** Shown when there are no rows. */
  empty?: string;
  /** 'sm' (14px) for the admin's denser panels; 'md' (16px) by default. */
  size?: 'sm' | 'md';
};

/** Label/value facts under a small heading (a product's specs, a project's details), split by dashed lines. */
const DetailRows = ({ title, rows, empty, size = 'md' }: DetailRowsProps) => {
  const text = size === 'sm' ? 'text-sm' : 'text-base';
  return (
    <Box className='min-w-0'>
      <Text className={`mb-2 ${text} font-semibold text-default`}>{title}</Text>
      {rows.length === 0 ? (
        <Text className={`${text} text-secondary`}>{empty}</Text>
      ) : (
        <Box component='dl' className={text}>
          {rows.map((row, i) => (
            <Box
              key={`${row.label}-${i}`}
              className={`flex items-baseline justify-between gap-4 border-b border-dashed border-line last:border-b-0 ${size === 'sm' ? 'py-1.5' : 'py-2'}`}
            >
              <Text
                component='dt'
                className={`shrink-0 ${text} text-secondary`}
              >
                {row.label}
              </Text>
              <Text
                component='dd'
                className={`min-w-0 text-right ${text} font-medium text-default`}
              >
                {row.value}
              </Text>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
};

export default DetailRows;
