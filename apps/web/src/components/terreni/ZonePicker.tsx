import { Box, Chip, NumberInput, Text } from '@mantine/core';
import type { FieldLayoutBlock, FieldZone } from '@/interfaces';

type ZonePickerProps = {
  blocks: FieldLayoutBlock[];
  value: FieldZone | null;
  onChange: (zone: FieldZone | null) => void;
};

/** "Blloku B, rreshtat 10–14": a block chip, then the rows from–to. */
const ZonePicker = ({ blocks, value, onChange }: ZonePickerProps) => {
  if (blocks.length === 0) return null;
  const block = blocks.find((b) => b.name === value?.block);
  const setRow = (key: 'rowsFrom' | 'rowsTo', v: string | number) =>
    value && onChange({ ...value, [key]: typeof v === 'number' ? v : null });

  return (
    <Box>
      <Text className='mb-1 text-base font-medium text-default'>
        Blloku dhe rreshtat
      </Text>
      <Chip.Group
        value={value?.block ?? ''}
        onChange={(name) =>
          onChange(
            typeof name === 'string' && name
              ? { block: name, rowsFrom: null, rowsTo: null }
              : null,
          )
        }
      >
        <Box className='flex flex-wrap gap-2'>
          {blocks.map((b) => (
            <Chip key={b.name} value={b.name} size='md'>
              Blloku {b.name}
            </Chip>
          ))}
        </Box>
      </Chip.Group>
      {value && (
        <Box className='mt-2 grid grid-cols-2 gap-2'>
          <NumberInput
            label='Nga rreshti'
            min={1}
            max={block?.rows}
            inputMode='numeric'
            value={value.rowsFrom ?? ''}
            onChange={(v) => setRow('rowsFrom', v)}
          />
          <NumberInput
            label='Deri te rreshti'
            min={1}
            max={block?.rows}
            inputMode='numeric'
            value={value.rowsTo ?? ''}
            onChange={(v) => setRow('rowsTo', v)}
          />
        </Box>
      )}
    </Box>
  );
};

export default ZonePicker;
