import { Button, Textarea, TextInput } from '@mantine/core';
import { IconPlus, IconX } from '@tabler/icons-react';
import type { DraftFileView } from '@/hooks';
import {
  ReportFieldType,
  type CableByTypeValue,
  type FieldValue,
  type NumberNoteValue,
  type ReportField,
  type ValuesListValue,
  type YesNoNoteValue,
} from '@/interfaces';
import BigNumberInput from './BigNumberInput';
import CameraButtons from './CameraButtons';
import DraftPhotoGrid from './DraftPhotoGrid';
import YesNoButtons from './YesNoButtons';

type ReportFieldInputProps = {
  field: ReportField;
  value: FieldValue | undefined;
  onChange: (value: FieldValue | undefined) => void;
  /** NUMBER_OF_TOTAL: the plan's total ("nga 576"). */
  total?: number | null;
  /** The photos / documents already added for this field. */
  files: DraftFileView[];
  onAddFiles: (files: File[]) => void;
  onRemoveFile: (id: string) => void;
  /** No room for more photos in this report. */
  photosFull: boolean;
  error?: string | null;
};

const NOTE_CLASSES = {
  label: 'mb-1 text-base font-semibold',
  input: 'text-lg',
};

const num = (value: FieldValue | undefined) =>
  typeof value === 'number' ? value : null;

/** The label with its unit, for the inputs that show the unit inside. */
const title = (field: ReportField) =>
  field.required ? `${field.label} *` : field.label;

/**
 * One field of the phase's daily report, drawn from the template by its
 * type (ReportFieldType): big numbers with the unit, Po / Jo toggles,
 * camera buttons for photos, a list for Voc values, metres per cable
 * type… ZONE fields are answered by the zone picker above.
 */
const ReportFieldInput = ({
  field,
  value,
  onChange,
  total,
  files,
  onAddFiles,
  onRemoveFile,
  photosFull,
  error,
}: ReportFieldInputProps) => {
  const photos = (
    <>
      <DraftPhotoGrid files={files} onRemove={onRemoveFile} />
      <CameraButtons
        onFiles={onAddFiles}
        disabled={photosFull}
        label={files.length ? 'Shto foto' : 'Bëj foto'}
      />
    </>
  );

  switch (field.type) {
    case ReportFieldType.NUMBER_OF_TOTAL:
    case ReportFieldType.NUMBER:
      return (
        <BigNumberInput
          label={title(field)}
          value={num(value)}
          onChange={(v) => onChange(v ?? undefined)}
          unit={field.unit}
          total={field.type === ReportFieldType.NUMBER_OF_TOTAL ? total : null}
          whole
          steppers
          error={error}
        />
      );

    case ReportFieldType.VALUE:
    case ReportFieldType.KWH:
      return (
        <BigNumberInput
          label={title(field)}
          value={num(value)}
          onChange={(v) => onChange(v ?? undefined)}
          unit={
            field.unit ??
            (field.type === ReportFieldType.KWH ? 'kWh' : undefined)
          }
          error={error}
        />
      );

    case ReportFieldType.NUMBER_PHOTO:
      return (
        <div className='flex flex-col gap-3'>
          {/* A count ("Shtylla me refuzim"), or a measured value with its unit (kN). */}
          <BigNumberInput
            label={title(field)}
            value={num(value)}
            onChange={(v) => onChange(v ?? undefined)}
            unit={field.unit}
            whole={!field.unit}
            steppers={!field.unit}
            error={error}
          />
          {(num(value) ?? 0) > 0 && photos}
        </div>
      );

    case ReportFieldType.NUMBER_NOTE: {
      const v = (value as NumberNoteValue | undefined) ?? null;
      return (
        <div className='flex flex-col gap-3'>
          <BigNumberInput
            label={title(field)}
            value={v?.value ?? null}
            onChange={(n) =>
              onChange(n === null ? undefined : { value: n, note: v?.note })
            }
            unit={field.unit}
            whole
            steppers
            error={error}
          />
          {(v?.value ?? 0) > 0 && (
            <Textarea
              label='Shënim'
              placeholder='Ku, pse…'
              autosize
              minRows={2}
              size='lg'
              value={v?.note ?? ''}
              onChange={(e) =>
                onChange({ value: v?.value ?? 0, note: e.currentTarget.value })
              }
              classNames={NOTE_CLASSES}
            />
          )}
        </div>
      );
    }

    case ReportFieldType.YES_NO_NOTE: {
      const v = (value as YesNoNoteValue | undefined) ?? null;
      return (
        <div className='flex flex-col gap-3'>
          <p className='text-lg font-semibold leading-snug text-default'>
            {title(field)}
          </p>
          <YesNoButtons
            label={field.label}
            value={v?.value ?? null}
            onChange={(yes) => onChange({ value: yes, note: v?.note })}
          />
          {v && (
            <Textarea
              label='Shënim (nëse duhet)'
              autosize
              minRows={2}
              size='lg'
              value={v.note ?? ''}
              onChange={(e) =>
                onChange({ value: v.value, note: e.currentTarget.value })
              }
              classNames={NOTE_CLASSES}
            />
          )}
          {/foto/i.test(`${field.label} ${field.help ?? ''}`) && photos}
          {error && (
            <p className='text-base font-semibold text-danger-fg'>{error}</p>
          )}
        </div>
      );
    }

    case ReportFieldType.PHOTO:
      return (
        <div className='flex flex-col gap-3'>
          <p className='text-lg font-semibold leading-snug text-default'>
            {title(field)}
          </p>
          {photos}
          {error && (
            <p className='text-base font-semibold text-danger-fg'>{error}</p>
          )}
        </div>
      );

    case ReportFieldType.FILE:
      return (
        <div className='flex flex-col gap-3'>
          <p className='text-lg font-semibold leading-snug text-default'>
            {title(field)}
          </p>
          <DraftPhotoGrid files={files} onRemove={onRemoveFile} />
          <CameraButtons
            onFiles={onAddFiles}
            documents
            label='Zgjidh skedarin (PDF / DWG)'
          />
          {error && (
            <p className='text-base font-semibold text-danger-fg'>{error}</p>
          )}
        </div>
      );

    case ReportFieldType.DATE:
      return (
        <TextInput
          type='date'
          label={title(field)}
          size='xl'
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.currentTarget.value || undefined)}
          error={error}
          classNames={{
            label: 'mb-1 text-lg font-semibold',
            input: 'h-16 text-2xl',
          }}
        />
      );

    case ReportFieldType.TEXT:
      return (
        <Textarea
          label={title(field)}
          autosize
          minRows={2}
          size='lg'
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.currentTarget.value || undefined)}
          error={error}
          classNames={{ label: 'mb-1 text-lg font-semibold', input: 'text-lg' }}
        />
      );

    case ReportFieldType.NUMBER_BY_TYPE: {
      const v = (value as CableByTypeValue | undefined) ?? {};
      const types = field.options?.length ? field.options : ['DC', 'AC'];
      return (
        <div className='flex flex-col gap-3'>
          <p className='text-lg font-semibold leading-snug text-default'>
            {title(field)}
          </p>
          {types.map((type) => (
            <BigNumberInput
              key={type}
              label={type}
              value={v[type] ?? null}
              unit={field.unit ?? 'm'}
              onChange={(n) => {
                const next = { ...v };
                if (n === null) delete next[type];
                else next[type] = n;
                onChange(Object.keys(next).length ? next : undefined);
              }}
            />
          ))}
          {error && (
            <p className='text-base font-semibold text-danger-fg'>{error}</p>
          )}
        </div>
      );
    }

    case ReportFieldType.VALUES_LIST: {
      // Sent as { value: how many, values }; older drafts may hold number[].
      const rows = Array.isArray(value)
        ? value
        : ((value as ValuesListValue | undefined)?.values ?? []);
      const save = (next: number[]) =>
        onChange(
          next.length ? { value: next.length, values: next } : undefined,
        );
      const setAt = (i: number, n: number | null) => {
        const next = [...rows];
        if (n === null) next.splice(i, 1);
        else next[i] = n;
        save(next);
      };
      return (
        <div className='flex flex-col gap-3'>
          <p className='text-lg font-semibold leading-snug text-default'>
            {title(field)}
          </p>
          {rows.map((n, i) => (
            <div key={i} className='flex items-end gap-2'>
              <div className='min-w-0 flex-1'>
                <BigNumberInput
                  label={`Stringu ${i + 1}`}
                  value={n}
                  unit={field.unit ?? 'V'}
                  onChange={(next) => setAt(i, next ?? 0)}
                />
              </div>
              <Button
                variant='default'
                h={64}
                w={64}
                px={0}
                aria-label={`Hiq stringun ${i + 1}`}
                onClick={() => setAt(i, null)}
              >
                <IconX size={26} />
              </Button>
            </div>
          ))}
          <Button
            size='lg'
            h={56}
            variant='light'
            leftSection={<IconPlus size={24} aria-hidden />}
            onClick={() => save([...rows, 0])}
          >
            Shto vlerë
          </Button>
          {error && (
            <p className='text-base font-semibold text-danger-fg'>{error}</p>
          )}
        </div>
      );
    }

    default:
      return null;
  }
};

export default ReportFieldInput;
