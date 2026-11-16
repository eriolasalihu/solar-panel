import { Box, Text } from '@mantine/core';
import { cx } from '@/components/common/cx';
import { STEP_SHORT, STEPS } from '../model/customsText';
import type { CustomsRelease } from '../model/types';

interface StepBarProps {
  release: CustomsRelease;
}

/** The six-part progress bar: done navy, current amber, coming grey. */
const StepBar = ({ release }: StepBarProps) => {
  const finished = release.status === 'received';
  return (
    <Box
      component='ol'
      aria-label={`Hapi ${release.currentStep} nga 6`}
      className='m-0 grid list-none grid-cols-6 gap-1.5 p-0'
    >
      {STEPS.map((step) => {
        const done = finished || step < release.currentStep;
        const current = !finished && step === release.currentStep;
        return (
          <Box component='li' key={step}>
            <Box
              className={cx(
                'h-1.5 rounded-full',
                done
                  ? 'bg-primary'
                  : current && release.status === 'open'
                    ? 'bg-warning-solid'
                    : 'bg-line-strong',
              )}
            />
            <Text
              className={cx(
                'mt-1 truncate text-[11.5px]',
                // On a phone only the current step keeps its name.
                current
                  ? 'overflow-visible font-bold text-default'
                  : 'text-secondary max-sm:sr-only',
              )}
            >
              {STEP_SHORT[step]}
            </Text>
          </Box>
        );
      })}
    </Box>
  );
};

export default StepBar;
