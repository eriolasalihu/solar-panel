import { TextInput, type TextInputProps } from '@mantine/core';
import { formatNumber, parseDecimal } from '@/utils';

type DecimalInputProps = Omit<
  TextInputProps,
  'value' | 'onChange' | 'onBlur' | 'size'
> & {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** Decimals kept when tidied up; 0 for whole numbers. */
  decimals?: number;
};

/**
 * A number typed as text with the phone's decimal keypad. Takes "9000",
 * "9 000" or "0,085"; on leaving the field it is shown the Albanian way
 * ("9 000").
 */
const DecimalInput = ({
  value,
  onChange,
  onBlur,
  decimals = 2,
  ...props
}: DecimalInputProps) => (
  <TextInput
    size='md'
    inputMode='decimal'
    autoComplete='off'
    value={value}
    onChange={(e) => onChange(e.currentTarget.value)}
    onBlur={() => {
      const parsed = parseDecimal(value);
      if (parsed !== null) onChange(formatNumber(parsed, decimals));
      onBlur?.();
    }}
    {...props}
  />
);

export default DecimalInput;
