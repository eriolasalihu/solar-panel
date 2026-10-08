import { Box, Text } from '@mantine/core';
import { useId, type ReactNode } from 'react';

type FormStepProps = {
  /** 1, 2, 3… shown in a small circle. */
  step: number;
  title: string;
  children: ReactNode;
};

/**
 * One numbered part of a longer form ("1 Produkti", "2 Sa dhe ku"…), so
 * the form reads as a few short steps instead of one long list.
 */
const FormStep = ({ step, title, children }: FormStepProps) => {
  const id = useId();
  return (
    <Box
      component='section'
      aria-labelledby={id}
      className='flex flex-col gap-3 border-line [&:not(:first-child)]:border-t [&:not(:first-child)]:pt-5'
    >
      <Box className='flex items-center gap-2'>
        <span
          aria-hidden
          className='flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-fg ring-1 ring-primary/30'
        >
          {step}
        </span>
        <Text
          component='h3'
          id={id}
          className='text-base font-semibold text-default'
        >
          <span className='sr-only'>Hapi {step}: </span>
          {title}
        </Text>
      </Box>
      {children}
    </Box>
  );
};

export default FormStep;
