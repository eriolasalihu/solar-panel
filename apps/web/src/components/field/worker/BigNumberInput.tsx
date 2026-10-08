import { ActionIcon, NumberInput } from '@mantine/core';
import { IconMinus, IconPlus } from '@tabler/icons-react';
import { useId } from 'react';

type BigNumberInputProps = {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  /** "shtylla", "m", "°", "kWh". */
  unit?: string;
  /** NUMBER_OF_TOTAL: "nga 576" under the number. */
  total?: number | null;
  /** Whole numbers only (counts). */
  whole?: boolean;
  /** Show the − / + buttons (counts). */
  steppers?: boolean;
  error?: string | null;
  required?: boolean;
};

const STEP = 'h-16 w-16 shrink-0 rounded-2xl';

/**
 * A number typed with the phone's number pad, in a big field (64px), with
 * big − / + buttons for counts and the unit beside it. Accepts "4,5".
 */
const BigNumberInput = ({
  label,
  value,
  onChange,
  unit,
  total,
  whole = false,
  steppers = false,
  error,
  required,
}: BigNumberInputProps) => {
  const set = (next: number | string) =>
    onChange(next === '' || next === null ? null : Number(next));
  const step = (by: number) => onChange(Math.max(0, (value ?? 0) + by));

  const id = useId();
  return (
    <div className='flex flex-col gap-1'>
      <label
        htmlFor={id}
        className='text-lg font-semibold leading-snug text-default'
      >
        {label}
        {required && <span className='text-danger-fg'> *</span>}
      </label>
      <div className='flex items-start gap-2'>
        {steppers && (
          <ActionIcon
            variant='default'
            className={STEP}
            aria-label={`Një më pak: ${label}`}
            onClick={() => step(-1)}
            disabled={!value}
          >
            <IconMinus size={28} />
          </ActionIcon>
        )}
        <NumberInput
          id={id}
          required={required}
          value={value ?? ''}
          onChange={set}
          min={0}
          allowNegative={false}
          allowDecimal={!whole}
          decimalSeparator=','
          inputMode={whole ? 'numeric' : 'decimal'}
          hideControls
          size='xl'
          error={error}
          rightSection={
            unit ? (
              <span className='pr-2 text-lg font-semibold text-secondary'>
                {unit}
              </span>
            ) : undefined
          }
          rightSectionWidth={
            unit ? Math.max(48, unit.length * 11 + 20) : undefined
          }
          classNames={{
            root: 'min-w-0 flex-1',
            input: 'h-16 text-3xl font-bold tabular-nums',
          }}
        />
        {steppers && (
          <ActionIcon
            variant='default'
            className={STEP}
            aria-label={`Një më shumë: ${label}`}
            onClick={() => step(1)}
          >
            <IconPlus size={28} />
          </ActionIcon>
        )}
      </div>
      {total ? (
        <p className='text-lg font-semibold text-secondary'>
          nga {total.toLocaleString('sq-AL')}
          {unit ? ` ${unit}` : ''} gjithsej
        </p>
      ) : null}
    </div>
  );
};

export default BigNumberInput;
