import { Button, Modal, Select, Textarea } from '@mantine/core';
import { useState } from 'react';
import { cx, DayInput } from '@/components/common';
import { formatDay, formatQty } from '@/features/terreni/format';
import { useSetPermitStep } from '@/features/terreni/queries';
import {
  fieldName,
  PERMIT_STATUS_LABELS,
  type PermitStatus,
  type PermitStepView,
  type PermitView,
  roofFieldSummary,
  type RoofView,
} from '@/features/terreni/shared';
import {
  Chip,
  type ChipTone,
  Eyebrow,
  Tag,
  TCard,
  TCardHeader,
} from '@/features/terreni/components';

// What the "Plani" tab adds for a roof project (SPEC-terreni-kulm §6.4):
// the parallel track "Leja dhe kyçja" and the list of the roof's fields.

const STATUS_TONE: Record<PermitStatus, ChipTone> = {
  kryer: 'success',
  ne_proces: 'primary',
  planifikuar: 'soft',
};

const STATUS_OPTIONS = (
  ['planifikuar', 'ne_proces', 'kryer'] as PermitStatus[]
).map((value) => ({ value, label: PERMIT_STATUS_LABELS[value] }));

const PermitEditModal = ({
  projectId,
  step,
  onClose,
}: {
  projectId: number;
  step: PermitStepView;
  onClose: () => void;
}) => {
  const save = useSetPermitStep(projectId);
  const [status, setStatus] = useState<PermitStatus>(step.status);
  const [doneDate, setDoneDate] = useState<string | null>(step.doneDate);
  const [note, setNote] = useState(step.note ?? '');
  return (
    <Modal
      opened
      onClose={onClose}
      size='sm'
      title={`${step.code} · ${step.title}`}
    >
      <div className='flex flex-col gap-3'>
        <Select
          label='Statusi'
          data={STATUS_OPTIONS}
          value={status}
          allowDeselect={false}
          onChange={(v) => v && setStatus(v as PermitStatus)}
        />
        <DayInput
          label='Data'
          clearable
          value={doneDate}
          onChange={setDoneDate}
        />
        <Textarea
          label='Shënim'
          autosize
          minRows={2}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
        <div className='mt-1 flex justify-end gap-2'>
          <Button variant='default' onClick={onClose}>
            Anulo
          </Button>
          <Button
            loading={save.isPending}
            onClick={() =>
              save.mutate(
                {
                  code: step.code,
                  status,
                  doneDate,
                  note: note.trim() || null,
                },
                { onSuccess: onClose },
              )
            }
          >
            Ruaj
          </Button>
        </div>
      </div>
    </Modal>
  );
};

/** "Leja dhe kyçja": seven steps with KEDS, ZRrE and the supplier. */
export const PermitCard = ({
  projectId,
  permit,
  canEdit,
}: {
  projectId: number;
  permit: PermitView;
  canEdit: boolean;
}) => {
  const [editing, setEditing] = useState<PermitStepView | null>(null);
  return (
    <TCard as='section' aria-label={permit.title}>
      <TCardHeader
        title={
          <>
            {permit.title} {permit.isProposal && <Tag kind='prop' />}
          </>
        }
        sub='Pistë paralele me KEDS, ZRrE dhe furnizuesin. Nuk e bllokon punën në kulm, por pa hapin 4 dhe 6 sistemi nuk lëshohet në punë.'
        action={
          <Chip tone='soft'>
            hapi {permit.current} nga {permit.steps.length}
          </Chip>
        }
      />
      <div className='mt-3 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7'>
        {permit.steps.map((step) => {
          const body = (
            <>
              <span className='font-mono text-[11px] font-semibold text-tertiary'>
                {step.code}
              </span>
              <b className='mt-0.5 line-clamp-3 block text-xs font-bold leading-tight text-default'>
                {step.title}
              </b>
              <span className='mt-1 block text-[11.5px] text-secondary'>
                {step.when}
              </span>
              <span className='mt-2 block'>
                <Chip tone={STATUS_TONE[step.status]}>
                  {PERMIT_STATUS_LABELS[step.status]}
                </Chip>
              </span>
              {step.doneDate && (
                <span className='mt-1 block text-[11px] text-tertiary'>
                  {formatDay(step.doneDate)}
                </span>
              )}
            </>
          );
          const box = cx(
            'min-w-0 rounded-xl border px-2.5 py-3 text-left',
            step.status === 'kryer'
              ? 'border-success-solid/30 bg-success-soft/50'
              : step.status === 'ne_proces'
                ? 'border-primary/40 bg-primary-soft'
                : 'border-line bg-surface-muted',
          );
          return canEdit ? (
            <button
              key={step.code}
              type='button'
              title={step.note ?? undefined}
              onClick={() => setEditing(step)}
              className={cx(
                box,
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
              )}
            >
              {body}
            </button>
          ) : (
            <div key={step.code} title={step.note ?? undefined} className={box}>
              {body}
            </div>
          );
        })}
      </div>
      <p className='mt-3 text-xs text-tertiary'>{permit.source}</p>
      {editing && (
        <PermitEditModal
          projectId={projectId}
          step={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </TCard>
  );
};

/** "Fushat e kulmit": strings, panels and U-profiles of each field. */
export const RoofFieldsList = ({ roof }: { roof: RoofView }) => (
  <div className='mt-4'>
    <Eyebrow className='mb-2'>Fushat e kulmit</Eyebrow>
    <ul className='grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(240px,1fr))]'>
      {roof.fields.map((field) => {
        const sum = roofFieldSummary(field, roof.strings);
        return (
          <li
            key={field.label}
            className='rounded-xl bg-surface-muted px-3 py-2.5 text-[12.5px] text-secondary'
          >
            <b className='mr-1.5 text-[13px] text-default'>
              {fieldName(field.label)}
            </b>
            {sum.strings} stringje · {formatQty(sum.panelsTarget)} panele ·{' '}
            {formatQty(sum.uprofilaTarget)} U-profila
          </li>
        );
      })}
    </ul>
  </div>
);
