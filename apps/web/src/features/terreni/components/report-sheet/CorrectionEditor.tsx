import { Button, NumberInput, Textarea } from '@mantine/core';
import { useState } from 'react';
import { cx } from '@/components/common';
import {
  unitDisplay,
  type LineCorrectionInput,
  type ReportSheetStep,
} from '@/features/terreni/shared';
import {
  buildCorrections,
  draftOf,
  type Corrections,
  type LineDraft,
} from './corrections';

/**
 * "Korrigjo": the engineer accepts less than reported on a sub-phase,
 * with the reason the reporter will read (SPEC §5.2). A line counted one
 * per unit is corrected by its units; any other by its quantity.
 */
const CorrectionEditor = ({
  step,
  corrections,
  onSave,
  onCancel,
}: {
  step: ReportSheetStep;
  corrections: Corrections;
  onSave: (lines: LineCorrectionInput[]) => void;
  onCancel: () => void;
}) => {
  const [drafts, setDrafts] = useState<Record<number, LineDraft>>(() =>
    Object.fromEntries(
      step.lines.map((l) => [l.id, draftOf(l, corrections[l.id])]),
    ),
  );
  const [reason, setReason] = useState(
    () => step.lines.map((l) => corrections[l.id]?.reason).find(Boolean) ?? '',
  );
  const [error, setError] = useState<string | null>(null);
  const label = (u: string) =>
    step.unitKind ? unitDisplay(step.unitKind, u) : u;

  const save = () => {
    const result = buildCorrections(step.lines, drafts, reason);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    onSave(result.corrections);
  };

  return (
    <div className='mt-3 flex flex-col gap-3 rounded-[14px] border border-line-strong bg-surface px-4 py-3.5'>
      {step.lines.map((line) => {
        const draft = drafts[line.id]!;
        const set = (next: LineDraft) => {
          setError(null);
          setDrafts((d) => ({ ...d, [line.id]: next }));
        };
        return draft.units ? (
          <fieldset key={line.id} className='min-w-0'>
            <legend className='mb-1.5 text-sm font-semibold text-default'>
              Çka pranon? {draft.units.length} nga {line.qty}
              {step.unitWord ? ` ${step.unitWord}` : ''}
            </legend>
            <div className='flex flex-wrap gap-1.5'>
              {line.units.map((u) => {
                const kept = draft.units!.includes(u);
                return (
                  <button
                    key={u}
                    type='button'
                    aria-pressed={kept}
                    onClick={() =>
                      set({
                        qty: line.qty,
                        units: kept
                          ? draft.units!.filter((x) => x !== u)
                          : [...draft.units!, u],
                      })
                    }
                    className={cx(
                      'rounded-md px-2.5 py-1 text-xs font-semibold transition-colors',
                      kept
                        ? 'bg-navy-fg text-canvas'
                        : 'bg-surface-muted text-tertiary line-through',
                    )}
                  >
                    {label(u)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ) : (
          <NumberInput
            key={line.id}
            label={`Sasia e pranuar${line.units.length ? ` (${line.units.map(label).join(', ')})` : ''}`}
            description={`Raportuar ${String(line.qty).replace('.', ',')}${step.unitWord ? ` ${step.unitWord}` : ''}.`}
            min={0}
            max={line.qty}
            decimalScale={2}
            decimalSeparator=','
            allowNegative={false}
            value={draft.qty}
            onChange={(v) =>
              set({ qty: typeof v === 'number' ? v : Number(v) })
            }
          />
        );
      })}
      <Textarea
        label='Arsyeja'
        description='Raportuesi e sheh te raporti i tij.'
        autosize
        minRows={2}
        maxRows={5}
        value={reason}
        onChange={(e) => {
          setError(null);
          setReason(e.currentTarget.value);
        }}
      />
      {error && (
        <p role='alert' className='text-sm font-semibold text-danger-fg'>
          {error}
        </p>
      )}
      <div className='flex justify-end gap-2'>
        <Button variant='default' size='xs' onClick={onCancel}>
          Anulo
        </Button>
        <Button size='xs' onClick={save}>
          Ruaj korrigjimin
        </Button>
      </div>
    </div>
  );
};

export default CorrectionEditor;
