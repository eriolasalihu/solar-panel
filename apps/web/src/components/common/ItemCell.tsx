import { Box, Text } from '@mantine/core';
import type { ReactNode } from 'react';

type ItemCellProps = {
  /** A 40px photo or icon tile. */
  media?: ReactNode;
  title: ReactNode;
  /** The code, category, place… in small grey text. */
  subtitle?: ReactNode;
};

/**
 * The first column of a DpTable row: photo, name in bold, a small line
 * under it. Every table uses it, so the tables read alike.
 */
const ItemCell = ({ media, title, subtitle }: ItemCellProps) => (
  <Box className='flex min-w-0 items-center gap-3'>
    {media && <Box className='shrink-0'>{media}</Box>}
    <Box className='min-w-0'>
      <Text className='text-body font-bold leading-snug text-default'>
        {title}
      </Text>
      {subtitle && (
        <Text component='div' className='mt-0.5 text-caption text-secondary'>
          {subtitle}
        </Text>
      )}
    </Box>
  </Box>
);

export default ItemCell;
