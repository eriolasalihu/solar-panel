import { ActionIcon, Box, Text } from '@mantine/core';
import { IconMinus, IconPlus } from '@tabler/icons-react';

/**
 * A big −/+ counter (Kërkesa: «10 paleta»; Pranimi: pallets that came):
 * easy with a thumb, no keyboard.
 */
const Stepper = ({
  value,
  onChange,
  min = 0,
  max,
  unit,
  label,
  size = 'lg',
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  /** After the number: "paleta". */
  unit?: string;
  /** For screen readers: what is counted. */
  label: string;
  size?: 'md' | 'lg';
}) => {
  const big = size === 'lg';
  const clamp = (n: number) =>
    Math.max(min, max === undefined ? n : Math.min(max, n));
  return (
    <Box className='flex items-center gap-3' role='group' aria-label={label}>
      <ActionIcon
        size={big ? 46 : 36}
        radius='md'
        variant='light'
        aria-label={`Më pak: ${label}`}
        disabled={value <= min}
        onClick={() => onChange(clamp(value - 1))}
      >
        <IconMinus size={18} />
      </ActionIcon>
      <Text
        aria-live='polite'
        className={`min-w-[4.5rem] text-center font-bold text-default ${big ? 'text-2xl' : 'text-lg'}`}
      >
        {value}
        {unit ? ` ${unit}` : ''}
      </Text>
      <ActionIcon
        size={big ? 46 : 36}
        radius='md'
        variant='light'
        aria-label={`Më shumë: ${label}`}
        disabled={max !== undefined && value >= max}
        onClick={() => onChange(clamp(value + 1))}
      >
        <IconPlus size={18} />
      </ActionIcon>
    </Box>
  );
};

export default Stepper;
