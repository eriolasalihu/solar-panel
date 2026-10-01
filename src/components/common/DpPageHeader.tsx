import { Box, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';

type DpPageHeaderProps = {
  title: string;
  description?: string;
  action?: ReactNode;
};

const DpPageHeader = ({ title, description, action }: DpPageHeaderProps) => (
  <Box className='flex flex-wrap items-center justify-between gap-4'>
    <Box>
      <Title order={2} className='text-2xl font-semibold text-default'>
        {title}
      </Title>
      {description && (
        <Text className='mt-1 text-sm text-secondary'>{description}</Text>
      )}
    </Box>
    {action}
  </Box>
);

export default DpPageHeader;
