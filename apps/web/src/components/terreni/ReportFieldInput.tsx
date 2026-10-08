import {
  Box,
  Button,
  FileButton,
  NumberInput,
  SegmentedControl,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { IconCamera, IconPaperclip } from '@tabler/icons-react';
import { DayInput } from '@/components/common';
import {
  ReportFieldType,
  type CableByTypeValue,
  type FieldValue,
  type NumberNoteValue,
  type ReportField,
  type YesNoNoteValue,
} from '@/interfaces';
import { formatNumber, pluralize } from '@/utils';

const CABLE_TYPES = ['DC', 'AC', 'Komunikim', 'Tokëzim'];

type ReportFieldInputProps = {
  field: ReportField;
  value: FieldValue | undefined;
  onChange: (value: FieldValue | undefined) => void;
  /** NUMBER_OF_TOTAL: "nga 640". */
  total?: number | null;
  /** PHOTO / NUMBER_PHOTO / FILE: the files picked for this field. */
  files: File[];
  onFiles: (files: File[]) => void;
};

const asNumber = (v: string | number) =>
  typeof v === 'number' ? v : v === '' ? undefined : Number(v);

const PhotoPick = ({
  files,
  onFiles,
  accept = 'image/*',
  label = 'Shto foto',
}: {
  files: File[];
  onFiles: (files: File[]) => void;
  accept?: string;
  label?: string;
}) => (
  <Box className='flex flex-wrap items-center gap-2'>
    <FileButton
      multiple
      accept={accept}
      onChange={(picked) => onFiles([...files, ...picked])}
    >
      {(props) => (
        <Button
          {...props}
          variant='default'
          size='md'
          leftSection={
            accept === 'image/*' ? (
              <IconCamera size={18} aria-hidden />
            ) : (
              <IconPaperclip size={18} aria-hidden />
            )
          }
        >
          {label}
        </Button>
      )}
    </FileButton>
    {files.length > 0 && (
      <Text className='text-sm text-secondary'>
        {accept === 'image/*'
          ? pluralize(files.length, 'foto', 'foto')
          : files.map((f) => f.name).join(', ')}
        {' · '}
        <button
          type='button'
          className='text-primary-fg underline'
          onClick={() => onFiles([])}
        >
          Hiq
        </button>
      </Text>
    )}
  </Box>
);

/**
 * One field of a phase's daily report, by its type: a number (with
 * "nga 640" for the progress field), yes/no with a note, cable metres per
 * type, a list of values, a date, photos or a file.
 */
const ReportFieldInput = ({
  field,
  value,
  onChange,
  total,
  files,
  onFiles,
}: ReportFieldInputProps) => {
  const label = field.label;
  const unit = field.unit;
  switch (field.type) {
    case ReportFieldType.NUMBER:
    case ReportFieldType.NUMBER_OF_TOTAL:
    case ReportFieldType.VALUE:
    case ReportFieldType.KWH:
      return (
        <NumberInput
          label={label}
          description={
            field.type === ReportFieldType.NUMBER_OF_TOTAL && total
              ? `nga ${formatNumber(total)}`
              : field.help
          }
          rightSection={
            <Text className='pr-2 text-sm text-secondary'>
              {field.type === ReportFieldType.KWH ? 'kWh' : unit}
            </Text>
          }
          rightSectionWidth={
            unit || field.type === ReportFieldType.KWH ? 72 : undefined
          }
          min={0}
          decimalSeparator=','
          inputMode='decimal'
          value={typeof value === 'number' ? value : ''}
          onChange={(v) => onChange(asNumber(v))}
        />
      );
    case ReportFieldType.YES_NO_NOTE: {
      const v = (value as YesNoNoteValue | undefined) ?? undefined;
      return (
        <Box>
          <Text className='mb-1 text-base font-medium text-default'>
            {label}
          </Text>
          <SegmentedControl
            fullWidth
            size='md'
            value={v ? (v.value ? 'yes' : 'no') : ''}
            onChange={(next) =>
              onChange({ value: next === 'yes', note: v?.note })
            }
            data={[
              { value: 'yes', label: 'Po' },
              { value: 'no', label: 'Jo' },
            ]}
          />
          <TextInput
            mt='xs'
            aria-label={`${label}: shënim`}
            placeholder='Shënim (opsional)'
            value={v?.note ?? ''}
            onChange={(e) =>
              onChange({
                value: v?.value ?? false,
                note: e.currentTarget.value,
              })
            }
          />
        </Box>
      );
    }
    case ReportFieldType.NUMBER_NOTE:
    case ReportFieldType.NUMBER_PHOTO: {
      const v = value as NumberNoteValue | number | undefined;
      const n = typeof v === 'number' ? v : v?.value;
      const note = typeof v === 'object' ? v.note : undefined;
      return (
        <Box className='flex flex-col gap-2'>
          <NumberInput
            label={label}
            description={field.help}
            min={0}
            inputMode='numeric'
            value={n ?? ''}
            onChange={(next) => {
              const num = asNumber(next);
              if (field.type === ReportFieldType.NUMBER_PHOTO) onChange(num);
              else {
                onChange(num === undefined ? undefined : { value: num, note });
              }
            }}
          />
          {field.type === ReportFieldType.NUMBER_NOTE ? (
            <TextInput
              aria-label={`${label}: shënim`}
              placeholder='Shënim'
              value={note ?? ''}
              onChange={(e) =>
                onChange({ value: n ?? 0, note: e.currentTarget.value })
              }
            />
          ) : (
            <PhotoPick files={files} onFiles={onFiles} />
          )}
        </Box>
      );
    }
    case ReportFieldType.NUMBER_BY_TYPE: {
      const v = (value as CableByTypeValue | undefined) ?? {};
      const types = field.options?.length ? field.options : CABLE_TYPES;
      return (
        <Box>
          <Text className='mb-1 text-base font-medium text-default'>
            {label}
          </Text>
          <Box className='grid grid-cols-2 gap-2'>
            {types.map((type) => (
              <NumberInput
                key={type}
                label={type}
                size='sm'
                min={0}
                inputMode='decimal'
                rightSection={
                  <Text className='pr-2 text-sm text-secondary'>
                    {unit ?? 'm'}
                  </Text>
                }
                value={v[type] ?? ''}
                onChange={(next) => {
                  const num = asNumber(next);
                  const copy = { ...v };
                  if (num === undefined) delete copy[type];
                  else copy[type] = num;
                  onChange(Object.keys(copy).length ? copy : undefined);
                }}
              />
            ))}
          </Box>
        </Box>
      );
    }
    case ReportFieldType.VALUES_LIST:
      return (
        <TextInput
          label={label}
          description={field.help ?? 'Ndaji me presje, p.sh. 712, 708, 715'}
          inputMode='decimal'
          rightSection={
            unit && <Text className='pr-2 text-sm text-secondary'>{unit}</Text>
          }
          defaultValue={Array.isArray(value) ? value.join(', ') : ''}
          onBlur={(e) => {
            const list = e.currentTarget.value
              .split(/[;,\s]+/)
              .map((x) => Number(x.replace(',', '.')))
              .filter((x) => Number.isFinite(x) && x !== 0);
            onChange(list.length ? list : undefined);
          }}
        />
      );
    case ReportFieldType.DATE:
      return (
        <DayInput
          label={label}
          value={typeof value === 'string' ? value : null}
          onChange={(v) => onChange(v ?? undefined)}
          clearable
        />
      );
    case ReportFieldType.TEXT:
      return (
        <Textarea
          label={label}
          autosize
          minRows={2}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.currentTarget.value || undefined)}
        />
      );
    case ReportFieldType.PHOTO:
      return (
        <Box>
          <Text className='mb-1 text-base font-medium text-default'>
            {label}
          </Text>
          <PhotoPick files={files} onFiles={onFiles} />
        </Box>
      );
    case ReportFieldType.FILE:
      return (
        <Box>
          <Text className='mb-1 text-base font-medium text-default'>
            {label}
          </Text>
          <PhotoPick
            files={files}
            onFiles={onFiles}
            accept='.pdf,.dwg,.dxf,application/pdf'
            label='Shto skedar'
          />
        </Box>
      );
    default:
      // ZONE is the report's own zone picker.
      return null;
  }
};

export default ReportFieldInput;
