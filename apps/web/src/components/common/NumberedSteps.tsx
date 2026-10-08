import { Box, Text } from '@mantine/core';
import type { ReactNode } from 'react';

/** Steps to follow in order (how-to pages, onboarding), each with a big numbered circle. */
const NumberedSteps = ({ steps }: { steps: ReactNode[] }) => (
  <Box component='ol' className='flex flex-col gap-4'>
    {steps.map((step, i) => (
      <Box component='li' key={i} className='flex items-start gap-4'>
        <span
          aria-hidden
          className='flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-on-primary'
        >
          {i + 1}
        </span>
        <Text component='div' className='pt-2 text-lg text-default'>
          <span className='sr-only'>Hapi {i + 1}: </span>
          {step}
        </Text>
      </Box>
    ))}
  </Box>
);

export default NumberedSteps;
