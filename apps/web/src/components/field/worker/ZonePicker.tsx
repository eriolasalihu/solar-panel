import { UnstyledButton } from '@mantine/core';
import type { FieldLayoutBlock, FieldZone } from '@/interfaces';
import { fieldZoneText } from '@/utils';

type ZonePickerProps = {
  blocks: FieldLayoutBlock[];
  value: FieldZone | null;
  onChange: (zone: FieldZone | null) => void;
};

const CHIP =
  'flex items-center justify-center rounded-xl font-bold ring-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const ON = 'bg-primary text-on-primary ring-primary';
const OFF = 'bg-surface text-default ring-line hover:bg-surface-hover';

/**
 * Where the team worked, by touch: the block (A, B…), then the rows —
 * tap the first row and the last (one tap = one row). Matches the
 * AutoCAD plan's numbering.
 */
const ZonePicker = ({ blocks, value, onChange }: ZonePickerProps) => {
  const block = blocks.find((b) => b.name === value?.block) ?? null;

  const pickRow = (row: number) => {
    if (!value) return;
    const { rowsFrom: from, rowsTo: to } = value;
    // Start a new range, or close the open one.
    if (from === null || (to !== null && to !== from)) {
      onChange({ ...value, rowsFrom: row, rowsTo: row });
    } else {
      onChange({
        ...value,
        rowsFrom: Math.min(from, row),
        rowsTo: Math.max(from, row),
      });
    }
  };

  const inRange = (row: number) =>
    value?.rowsFrom != null &&
    row >= value.rowsFrom &&
    row <= (value.rowsTo ?? value.rowsFrom);

  return (
    <div className='flex flex-col gap-4'>
      <div
        role='radiogroup'
        aria-label='Blloku'
        className='flex flex-wrap gap-3'
      >
        {blocks.map((b) => {
          const on = b.name === value?.block;
          return (
            <UnstyledButton
              key={b.name}
              role='radio'
              aria-checked={on}
              onClick={() =>
                onChange({ block: b.name, rowsFrom: null, rowsTo: null })
              }
              className={`${CHIP} h-16 min-w-16 px-4 text-2xl ${on ? ON : OFF}`}
            >
              {b.name}
            </UnstyledButton>
          );
        })}
      </div>

      {block && (
        <div>
          <p className='mb-2 text-base font-semibold text-secondary'>
            Rreshtat: prek të parin dhe të fundit
          </p>
          <div className='grid grid-cols-6 gap-2'>
            {Array.from({ length: block.rows }, (_, i) => i + 1).map((row) => {
              const on = inRange(row);
              return (
                <UnstyledButton
                  key={row}
                  aria-pressed={on}
                  aria-label={`Rreshti ${row}`}
                  onClick={() => pickRow(row)}
                  className={`${CHIP} h-12 text-lg ${on ? ON : OFF}`}
                >
                  {row}
                </UnstyledButton>
              );
            })}
          </div>
        </div>
      )}

      {value && (
        <div className='flex items-center justify-between gap-3 rounded-xl bg-primary-soft px-3 py-2'>
          <span
            className='text-lg font-bold text-primary-fg'
            aria-live='polite'
          >
            {fieldZoneText(value)}
          </span>
          <UnstyledButton
            onClick={() => onChange(null)}
            className='min-h-11 rounded-lg px-3 text-base font-semibold text-secondary hover:bg-surface-hover'
          >
            Pastro
          </UnstyledButton>
        </div>
      )}
    </div>
  );
};

export default ZonePicker;
