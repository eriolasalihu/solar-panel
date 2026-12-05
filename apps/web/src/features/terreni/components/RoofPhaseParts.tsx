import { IconCheck, IconInfoCircle, IconPlus } from '@tabler/icons-react';
import { cx } from '@/components/common';
import useNotification from '@/hooks/useNotification';
import { useSetStepDone } from '@/features/terreni/queries';
import type {
  PhaseView,
  StepView,
  TerreniCapabilities,
} from '@/features/terreni/shared';
import { Banner, Tag, TCard, TCardHeader } from '@/features/terreni/components';

// The pieces a roof phase adds to the "Faza" tab (SPEC-terreni-kulm §6.1):
// "Pse ka rëndësi", the safety and question banners, and the card of the
// proposed steps of a phase the engineer's document does not split. They
// render nothing on a ground phase, whose template has none of these.

const NOT_YET = 'Vjen në raundin tjetër: shtohet nga inxhinieri në blueprint.';

/** "Pse ka rëndësi": one grey box under the facts row of the hero. */
export const WhyBox = ({ phase }: { phase: PhaseView }) =>
  phase.why ? (
    <div className='mt-3 flex items-start gap-2.5 rounded-xl bg-surface-muted px-3.5 py-2.5 text-[13px] leading-snug text-secondary'>
      <IconInfoCircle
        size={16}
        aria-hidden
        className='mt-0.5 shrink-0 text-tertiary'
      />
      <p>
        <b className='text-default'>Pse ka rëndësi.</b> {phase.why}{' '}
        {phase.whyIsProposal !== false && <Tag kind='prop' />}
      </p>
    </div>
  ) : null;

/** The red "Siguria." banner and the amber open question, when the phase has them. */
export const PhaseNotes = ({ phase }: { phase: PhaseView }) => {
  if (!phase.safetyNote && !phase.questionNote) return null;
  return (
    <div className='flex flex-col gap-3'>
      {phase.safetyNote && (
        <Banner tone='bad' role='alert'>
          <b>Siguria.</b> {phase.safetyNote} <Tag kind='prop' />
        </Banner>
      )}
      {phase.questionNote && (
        <Banner tone='warn'>
          <Tag kind='ask' className='mr-1.5' />
          {phase.questionNote}
        </Banner>
      )}
    </div>
  );
};

const GuideCheckRow = ({
  step,
  index,
  projectId,
  locked,
  canTick,
}: {
  step: StepView;
  index: number;
  projectId: number;
  locked: boolean;
  canTick: boolean;
}) => {
  const setDone = useSetStepDone(projectId);
  const box = (
    <span
      className={cx(
        'grid h-[22px] w-[22px] shrink-0 place-items-center rounded-[6px] border-2',
        step.isDone
          ? 'border-success-solid bg-success-solid text-white'
          : 'border-line-strong bg-surface',
      )}
    >
      {step.isDone && <IconCheck size={14} aria-hidden />}
    </span>
  );
  return (
    <li className='grid grid-cols-[22px_26px_minmax(0,1fr)] items-start gap-3 border-t border-line px-5 py-3'>
      {canTick && !locked ? (
        <button
          type='button'
          role='checkbox'
          aria-checked={step.isDone}
          aria-label={`Hapi ${index}: ${step.title}`}
          disabled={setDone.isPending}
          onClick={() =>
            setDone.mutate({ code: step.code, isDone: !step.isDone })
          }
          className='rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
        >
          {box}
        </button>
      ) : (
        box
      )}
      <span className='grid h-[22px] w-[26px] place-items-center rounded-md bg-surface-muted font-mono text-xs font-semibold text-secondary'>
        {index}
      </span>
      <span
        className={cx(
          'text-[13.5px] leading-snug',
          step.isDone ? 'text-secondary' : 'text-default',
        )}
      >
        {step.title}
      </span>
    </li>
  );
};

/**
 * The proposed steps of a phase (roof 6, 7.1, 7.4, 7.7). A checklist guide
 * (7.1, 7.7) is ticked step by step and stands in place of "Nënfazat";
 * a guidance one (6, 7.4) is a numbered list above it.
 */
export const GuideCard = ({
  phase,
  projectId,
  capabilities,
}: {
  phase: PhaseView;
  projectId: number;
  capabilities: TerreniCapabilities;
}) => {
  const notify = useNotification();
  const guide = phase.guide;
  if (!guide) return null;
  const steps = phase.steps.filter((s) => s.isGuide);
  const done = steps.filter((s) => s.isDone).length;
  const locked = phase.progress.status === 'kryer';
  const title = guide.isChecklist
    ? `${guide.title} (${done} nga ${steps.length})`
    : guide.title;
  return (
    <TCard padding={false}>
      <div className='px-5 pt-[18px]'>
        <TCardHeader
          title={
            <>
              {title} {guide.isProposal && <Tag kind='prop' />}
            </>
          }
          sub={
            guide.intro ??
            (guide.isChecklist
              ? undefined
              : 'Udhëzues për çdo grup: nuk raportohet veç e veç.')
          }
        />
      </div>
      {guide.isChecklist ? (
        <ul className='mt-3'>
          {steps.map((step, i) => (
            <GuideCheckRow
              key={step.code}
              step={step}
              index={i + 1}
              projectId={projectId}
              locked={locked}
              canTick={capabilities.review}
            />
          ))}
        </ul>
      ) : (
        <ol className='mt-3'>
          {guide.steps.map((step) => (
            <li
              key={step.code}
              className='grid grid-cols-[26px_minmax(0,1fr)] items-start gap-3 border-t border-line px-5 py-3'
            >
              <span className='grid h-[22px] w-[26px] place-items-center rounded-md bg-surface-muted font-mono text-xs font-semibold text-secondary'>
                {step.sort}
              </span>
              <span className='text-[13.5px] leading-snug text-default'>
                {step.text}
              </span>
            </li>
          ))}
        </ol>
      )}
      {guide.isChecklist && capabilities.manage ? (
        <div className='border-t border-line px-5 py-3.5'>
          <button
            type='button'
            onClick={() => notify.error(NOT_YET, 'Shto hap')}
            className='inline-flex items-center gap-2 text-sm font-semibold text-primary-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            <IconPlus size={16} aria-hidden /> Shto hap
          </button>
        </div>
      ) : (
        <div className='pb-2' />
      )}
    </TCard>
  );
};
