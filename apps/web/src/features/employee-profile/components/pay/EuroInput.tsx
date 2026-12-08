import { NumberInput } from '@mantine/core';

export const EuroInput = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | number;
  onChange: (v: string | number) => void;
}) => (
  <NumberInput
    label={label}
    required
    min={0}
    max={100000}
    decimalScale={2}
    decimalSeparator=','
    thousandSeparator='.'
    prefix='€ '
    hideControls
    value={value}
    onChange={onChange}
  />
);
