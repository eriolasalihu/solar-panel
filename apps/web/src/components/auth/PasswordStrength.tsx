import { Box, Progress, Text } from '@mantine/core';
import { IconCheck, IconX } from '@tabler/icons-react';
import { toneToMantine, type Tone } from '@/config';
import { PASSWORD_MIN_LENGTH } from '@/schema';

const RULES = [
  {
    label: `Të paktën ${PASSWORD_MIN_LENGTH} karaktere`,
    test: (v: string) => v.length >= PASSWORD_MIN_LENGTH,
  },
  { label: 'Një shkronjë', test: (v: string) => /[A-Za-z]/.test(v) },
  { label: 'Një numër', test: (v: string) => /\d/.test(v) },
  {
    label: 'Një simbol (opsional, më i fortë)',
    test: (v: string) => /[^A-Za-z0-9]/.test(v),
  },
];

/** Bar tone by how many rules pass (0–4). */
const TONES: Tone[] = ['danger', 'danger', 'warning', 'warning', 'success'];

// Live checklist under the password field; mirrors registerSchema's rules.
const PasswordStrength = ({ value }: { value: string }) => {
  const passed = RULES.filter((rule) => rule.test(value)).length;

  return (
    <Box className='mt-2'>
      <Progress
        value={(passed / RULES.length) * 100}
        color={toneToMantine(TONES[passed] ?? 'danger')}
        size={4}
        radius='xl'
        transitionDuration={200}
      />
      <Box className='mt-2 grid grid-cols-2 gap-x-3 gap-y-1'>
        {RULES.map((rule) => {
          const ok = rule.test(value);
          return (
            <Text
              key={rule.label}
              className={`flex items-center gap-1 text-xs ${ok ? 'text-success-fg' : 'text-secondary'}`}
            >
              {ok ? <IconCheck size={13} /> : <IconX size={13} />}
              {rule.label}
            </Text>
          );
        })}
      </Box>
    </Box>
  );
};

export default PasswordStrength;
