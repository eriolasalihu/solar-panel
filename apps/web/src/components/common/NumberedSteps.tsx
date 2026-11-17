import { Box, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { cx } from '@/components/common';

type NumberedStepsProps = {
  steps: ReactNode[];
  /** The admin's denser size: 28px circles and 14px text. */
  compact?: boolean;
};

/** Steps to follow in order (how-to pages, onboarding), each with a numbered circle (big by default). */
const NumberedSteps = ({ steps, compact = false }: NumberedStepsProps) => (
  <Box
    component='ol'
    className={cx('flex flex-col', compact ? 'gap-3' : 'gap-4')}
  >
    {steps.map((step, i) => (
      <Box
        component='li'
        key={i}
        className={cx('flex items-start', compact ? 'gap-3' : 'gap-4')}
      >
        <span
          aria-hidden
          className={cx(
            'flex shrink-0 items-center justify-center rounded-full bg-primary font-bold text-on-primary',
            compact ? 'h-7 w-7 text-sm' : 'h-11 w-11 text-xl',
          )}
        >
          {i + 1}
        </span>
        <Text
          component='div'
          className={cx(
            'text-default',
            compact ? 'pt-1 text-sm' : 'pt-2 text-lg',
          )}
        >
          <span className='sr-only'>Hapi {i + 1}: </span>
          {step}
        </Text>
      </Box>
    ))}
  </Box>
);

export default NumberedSteps;
