import { Box, Text } from '@mantine/core';
import { CALC_STEPS } from '@/config';

/** "Hapi 1 nga 2 · Të dhënat" over a small bar of the two steps. */
const StepLabel = ({ step }: { step: 1 | 2 }) => (
  <Box className='mb-5 flex flex-col gap-2'>
    <Text className='text-sm font-semibold text-secondary'>
      Hapi {step} nga {CALC_STEPS.length} · {CALC_STEPS[step - 1]}
    </Text>
    <Box aria-hidden className='flex gap-1'>
      {CALC_STEPS.map((label, i) => (
        <span
          key={label}
          className={`h-1.5 flex-1 rounded-full ${i < step ? 'bg-accent' : 'bg-line'}`}
        />
      ))}
    </Box>
  </Box>
);

export default StepLabel;
