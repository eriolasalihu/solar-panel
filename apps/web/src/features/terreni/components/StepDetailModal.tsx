import { Button, Modal, TextInput } from '@mantine/core';
import { IconCamera, IconCheck, IconClipboardText } from '@tabler/icons-react';
import { useState } from 'react';
import { useIsMobile } from '@/hooks';
import { formatQty } from '@/features/terreni/format';
import {
  useSetStepDone,
  useSetStepTitle,
  useTerreniReports,
} from '@/features/terreni/queries';
import {
  FREE_SLOT_TAG,
  type PhaseView,
  type StepView,
  type TerreniCapabilities,
} from '@/features/terreni/shared';
import {
  Banner,
  Bar,
  Chip,
  Eyebrow,
  isRoofPhase,
  photoSrc,
  SketchBox,
  Tag,
} from '@/features/terreni/components';

/**
 * A sub-step in full: the sketch, what is done and how it is reported,
 * the phase's checks that go with it, the photos the field sent for it,
 * and "Raporto për këtë hap". Engineers tick a check step here and
 * rename an "Etj." slot.
 */
const StepDetailModal = ({
  projectId,
  phase,
  step,
  capabilities,
  onClose,
  onReport,
}: {
  projectId: number;
  phase: PhaseView;
  step: StepView | null;
  capabilities: TerreniCapabilities;
  onClose: () => void;
  onReport: (code: string) => void;
}) => {
  const isMobile = useIsMobile();
  const setDone = useSetStepDone(projectId);
  const setTitle = useSetStepTitle(projectId);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle_] = useState('');
  const approved = useTerreniReports(
    projectId,
    { phase: phase.code, status: 'APPROVED', limit: 50 },
    step !== null && phase.section === 'terren',
  );
  if (!step) return null;
  const unit = step.kind === 'unit' && step.target !== null;
  const roof = isRoofPhase(phase);
  const howTo = step.howTo ?? [];
  const photos = (approved.data?.items ?? [])
    .filter((r) => r.lines.some((l) => l.stepCode === step.code))
    .flatMap((r) => r.photos.filter((p) => p.uploaded && p.url))
    .slice(0, 8);
  const canReport =
    step.applicable &&
    capabilities.report &&
    phase.section === 'terren' &&
    phase.progress.status !== 'kryer';

  return (
    <Modal
      opened
      onClose={onClose}
      size={760}
      fullScreen={isMobile}
      title={
        <span className='block'>
          <span className='block text-xs font-semibold text-secondary'>
            Faza {phase.nr} · {phase.shortTitle} · nënfaza {step.nr}{' '}
            <span className='text-tertiary'>(ref. {step.ref})</span>
          </span>
          <span className='mt-1 block text-lg font-extrabold text-default'>
            {step.title}
          </span>
        </span>
      }
    >
      <div className='flex flex-col gap-4'>
        <div className='grid gap-5 md:grid-cols-[280px_minmax(0,1fr)]'>
          <SketchBox
            id={step.code}
            title={step.title}
            className='aspect-[4/3] w-full rounded-[14px]'
            dim={!step.applicable}
            zoom
          />
          <div className='flex flex-col gap-3'>
            <div className='flex flex-wrap items-center gap-1.5'>
              {step.documentNote && <Tag kind='opt'>{step.documentNote}</Tag>}
              {step.isQuestion && <Tag kind='ask' />}
              {step.conditionTag && <Tag kind='cond'>{step.conditionTag}</Tag>}
              {step.isEngineerCheck && <Tag kind='ctl' />}
              {step.isEditableSlot && (
                <Tag kind='opt'>{roof ? FREE_SLOT_TAG : 'editueshme'}</Tag>
              )}
              {!step.applicable ? (
                <Chip tone='soft'>Nuk aplikohet për këtë projekt</Chip>
              ) : unit ? (
                <Chip
                  tone={
                    step.pct >= 1
                      ? 'success'
                      : step.doneQty
                        ? 'primary'
                        : 'soft'
                  }
                >
                  {formatQty(step.doneQty)} / {formatQty(step.target ?? 0)}{' '}
                  {step.unit?.code}
                </Chip>
              ) : (
                <Chip tone={step.isDone ? 'success' : 'soft'}>
                  {step.isDone ? 'E kryer' : 'Pa kryer'}
                </Chip>
              )}
            </div>
            {step.isQuestion && step.questionNote && (
              <Banner tone='warn'>{step.questionNote}</Banner>
            )}
            <div>
              <Eyebrow className='mb-1'>Çfarë bëhet</Eyebrow>
              <div className='text-sm text-default'>
                {step.description ?? '—'}
              </div>
              {step.descriptionIsProposal && (
                <div className='mt-1 text-xs text-tertiary'>
                  Përshkrim ndihmës i propozuar — verifikohet nga inxhinieri.{' '}
                  <Tag kind='prop' />
                </div>
              )}
            </div>
            <div>
              <Eyebrow className='mb-1'>Si raportohet</Eyebrow>
              <div className='text-sm text-default'>
                {step.record ? (
                  <>
                    {step.record}
                    {unit && (
                      <span className='mt-1 block font-semibold tabular-nums'>
                        {formatQty(step.doneQty)} /{' '}
                        {formatQty(step.target ?? 0)} {step.unit?.code} ·{' '}
                        {Math.round(step.pct * 100)}%
                      </span>
                    )}
                  </>
                ) : unit ? (
                  <>
                    Raportuesi shënon çdo ditë sasinë e re në{' '}
                    <b>{step.unit?.code}</b>. Progresi llogaritet ndaj
                    objektivit {formatQty(step.target ?? 0)} {step.unit?.code}{' '}
                    nga sasitë e projektit.
                  </>
                ) : (
                  'Shënohet ✓ kur hapi është kryer plotësisht; inxhinieri e konfirmon.'
                )}
              </div>
            </div>
            {unit && (
              <Bar
                pct={step.pct}
                className='!h-[9px]'
                label={`${Math.round(step.pct * 100)}%`}
              />
            )}
            {!unit && step.applicable && capabilities.review && (
              <div>
                <Button
                  size='xs'
                  variant={step.isDone ? 'default' : 'light'}
                  leftSection={<IconCheck size={14} aria-hidden />}
                  loading={setDone.isPending}
                  onClick={() =>
                    setDone.mutate({ code: step.code, isDone: !step.isDone })
                  }
                >
                  {step.isDone ? 'Hiq shenjën ✓' : 'Shëno të kryer ✓'}
                </Button>
              </div>
            )}
            {step.isEditableSlot && capabilities.manage && (
              <div>
                {renaming ? (
                  <div className='flex flex-wrap items-end gap-2'>
                    <TextInput
                      label='Emri i nënfazës për këtë projekt'
                      size='sm'
                      value={title}
                      onChange={(e) => setTitle_(e.currentTarget.value)}
                      className='min-w-[220px] flex-1'
                      data-autofocus
                    />
                    <Button
                      size='sm'
                      loading={setTitle.isPending}
                      disabled={!title.trim()}
                      onClick={() =>
                        setTitle.mutate(
                          { code: step.code, title: title.trim() },
                          { onSuccess: () => setRenaming(false) },
                        )
                      }
                    >
                      Ruaj
                    </Button>
                  </div>
                ) : (
                  <Button
                    size='xs'
                    variant='default'
                    onClick={() => {
                      setTitle_(
                        step.title === step.templateTitle ? '' : step.title,
                      );
                      setRenaming(true);
                    }}
                  >
                    Riemëro vendin e lirë
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {howTo.length > 0 && (
          <div>
            <Eyebrow className='mb-2'>
              {step.howToLabel ?? 'Hap pas hapi'} <Tag kind='prop' />
            </Eyebrow>
            <ol className='flex flex-col gap-2'>
              {howTo.map((text, i) => (
                <li
                  key={text}
                  className='grid grid-cols-[26px_minmax(0,1fr)] items-start gap-3 text-[13.5px] leading-snug text-default'
                >
                  <span className='grid h-[22px] w-[26px] place-items-center rounded-md bg-surface-muted font-mono text-xs font-semibold text-secondary'>
                    {i + 1}
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {phase.checks.length > 0 && (
          <div>
            <Eyebrow className='mb-2'>
              Kontrollet e fazës që lidhen me këtë hap
            </Eyebrow>
            <ul className='flex flex-col gap-2'>
              {phase.checks.slice(0, 2).map((check) => (
                <li
                  key={check.id}
                  className='flex items-start gap-2.5 text-[13.5px] text-default'
                >
                  <IconCheck
                    size={16}
                    aria-hidden
                    className='mt-0.5 shrink-0 text-tertiary'
                  />
                  <span>
                    {check.text}{' '}
                    {check.proposalStatus === 'propozim' && <Tag kind='prop' />}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <Eyebrow className='mb-2'>Fotot nga terreni</Eyebrow>
          <div className='grid grid-cols-4 gap-2'>
            {photos.length
              ? photos.map((photo) => (
                  <img
                    key={photo.id}
                    src={photoSrc(photo.url as string)}
                    alt=''
                    loading='lazy'
                    className='aspect-square w-full rounded-[10px] bg-surface-muted object-cover'
                  />
                ))
              : [0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className='grid aspect-square place-items-center rounded-[10px] border border-dashed border-line-strong bg-surface-muted text-tertiary'
                  >
                    <IconCamera size={18} aria-hidden />
                  </div>
                ))}
          </div>
        </div>

        <div className='flex flex-wrap justify-end gap-2.5'>
          <Button variant='default' onClick={onClose}>
            Mbyll
          </Button>
          {canReport && (
            <Button
              leftSection={<IconClipboardText size={16} aria-hidden />}
              onClick={() => onReport(phase.code)}
            >
              Raporto për këtë hap
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default StepDetailModal;
