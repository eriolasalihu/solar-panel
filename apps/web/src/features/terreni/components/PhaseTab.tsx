import { Button, Modal, Textarea, TextInput } from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCheck,
  IconChevronRight,
  IconClipboardText,
  IconClock,
  IconFileText,
  IconList,
  IconPencil,
  IconPlayerPlay,
  IconPlus,
} from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { cx } from '@/components/common';
import { PhaseMaterialCard } from '@/features/transporti/components';
import useNotification from '@/hooks/useNotification';
import {
  formatDay,
  formatDayYear,
  formatPct,
  formatQty,
  formatRate,
  relativeDays,
} from '@/features/terreni/format';
import {
  useDecideCheck,
  usePatchPhase,
  useResolveProblem,
  useSetCheck,
  useSetPhaseStatus,
  useTerreniReports,
} from '@/features/terreni/queries';
import {
  type CheckView,
  daysBetween,
  FREE_SLOT_TAG,
  type PhaseView,
  type ProjectDetail,
  type ReportView,
  type StepView,
  type TerreniCapabilities,
} from '@/features/terreni/shared';
import { GuideCard, PhaseNotes, WhyBox } from './RoofPhaseParts';
import {
  Banner,
  Bar,
  Chip,
  Eyebrow,
  isRoofPhase,
  isUnitPhase,
  ReportRow,
  SketchBox,
  statusChipTone,
  statusLabel,
  Tag,
  TCard,
  TCardHeader,
  TEmpty,
} from '@/features/terreni/components';

type PhaseTabProps = {
  detail: ProjectDetail;
  phase: PhaseView;
  capabilities: TerreniCapabilities;
  onPick: (code: string) => void;
  onOpenStep: (step: StepView) => void;
  onReport: (code: string) => void;
  onAllReports: () => void;
  onOpenReport: (report: ReportView) => void;
};

const NOT_YET = 'Vjen në raundin tjetër: shtohet nga inxhinieri në blueprint.';

// ---------- Hero ----------

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className='min-w-0'>
    <small className='mb-0.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-tertiary'>
      {label}
    </small>
    <b className='text-[13.5px] font-semibold text-default'>{children}</b>
  </div>
);

const ResponsibleEditor = ({
  projectId,
  phase,
}: {
  projectId: number;
  phase: PhaseView;
}) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(phase.responsible.text ?? '');
  const patch = usePatchPhase(projectId);
  return (
    <>
      <button
        type='button'
        aria-label='Ndrysho përgjegjësin'
        onClick={() => {
          setText(phase.responsible.text ?? '');
          setOpen(true);
        }}
        className='ml-1.5 inline-flex align-middle text-tertiary hover:text-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
      >
        <IconPencil size={14} aria-hidden />
      </button>
      <Modal
        opened={open}
        onClose={() => setOpen(false)}
        title='Përgjegjësi i fazës'
        size='sm'
      >
        <TextInput
          label='Kush përgjigjet për këtë fazë'
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
          data-autofocus
        />
        <div className='mt-4 flex justify-end gap-2'>
          <Button variant='default' onClick={() => setOpen(false)}>
            Anulo
          </Button>
          <Button
            loading={patch.isPending}
            onClick={() =>
              patch.mutate(
                { code: phase.code, responsibleText: text.trim() || null },
                { onSuccess: () => setOpen(false) },
              )
            }
          >
            Ruaj
          </Button>
        </div>
      </Modal>
    </>
  );
};

/** How far a phase is, in its own unit: "2 / 4 copë", "3 / 5 hapa". */
const progressBig = (phase: PhaseView): ReactNode => {
  const p = phase.progress;
  const unit = isUnitPhase(phase) && p.target !== null;
  if (unit) {
    return (
      <>
        {formatQty(p.doneQty)}{' '}
        <small className='text-[15px] font-semibold tracking-normal text-secondary'>
          / {formatQty(p.target ?? 0)} {p.unitCode}
        </small>
      </>
    );
  }
  if (phase.steps.length) {
    return (
      <>
        {p.stepsDone}{' '}
        <small className='text-[15px] font-semibold tracking-normal text-secondary'>
          / {p.stepsApplicable}{' '}
          {phase.progressRule === 'avg_steps' ? 'nënfaza' : 'hapa'}
        </small>
      </>
    );
  }
  return p.status === 'kryer' ? 'E kryer' : 'Pa filluar';
};

/** What is still to do, in a few words ("mbeten 2"). */
const remainingText = (phase: PhaseView) => {
  const p = phase.progress;
  if (p.status === 'kryer') return 'e kryer';
  if (isUnitPhase(phase) && p.target !== null) {
    const left = p.remaining ?? Math.max(0, p.target - p.doneQty);
    return `mbeten ${formatQty(left)}`;
  }
  if (phase.steps.length) return `mbeten ${p.stepsApplicable - p.stepsDone}`;
  return 'faza e tërë';
};

/** Days a phase not yet done is past its plan (0 when on time). */
const lateDays = (phase: PhaseView, today: string) => {
  const p = phase.progress;
  if (p.status === 'kryer' || !phase.planEnd) return 0;
  if (p.daysLate) return p.daysLate;
  return today > phase.planEnd ? daysBetween(phase.planEnd, today) : 0;
};

/** The progress box at the right of the phase card. */
const ProgressBox = ({
  phase,
  onAllReports,
  className,
}: {
  phase: PhaseView;
  onAllReports: () => void;
  className?: string;
}) => {
  const p = phase.progress;
  const unit = isUnitPhase(phase) && p.target !== null;
  const done = p.status === 'kryer';
  return (
    <div
      className={cx(
        'self-start rounded-[16px] bg-surface p-4 ring-1 ring-line shadow-card',
        className,
      )}
    >
      <div className='flex items-center justify-between gap-2'>
        <Eyebrow>Progresi</Eyebrow>
        {phase.section !== 'para' && (
          <button
            type='button'
            onClick={onAllReports}
            className='inline-flex items-center gap-1 text-xs font-semibold text-primary-fg hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            Raportet e fazës <IconArrowRight size={13} aria-hidden />
          </button>
        )}
      </div>
      <div className='mt-2 flex items-baseline justify-between gap-3'>
        <div className='text-[30px] font-extrabold leading-none tracking-tightest tabular-nums text-default'>
          {progressBig(phase)}
        </div>
        <div className='text-xl font-extrabold tabular-nums text-default'>
          {Math.round(p.pct * 100)}%
        </div>
      </div>
      <Bar
        pct={p.pct}
        tone={done ? 'success' : 'ink'}
        className='mt-3 !h-[7px]'
        label={`Progresi ${formatPct(p.pct)}`}
      />
      <div className='mt-2 flex items-center justify-between gap-2 text-[11.5px] text-secondary'>
        <span>
          {unit || phase.progressRule === 'avg_steps'
            ? 'nga raportet e pranuara'
            : 'nga hapat e shënuar'}
        </span>
        <b className='font-semibold text-default'>{remainingText(phase)}</b>
      </div>
    </div>
  );
};

/**
 * The phase card, after the Terreni design: the sketch; "Faza 8.8" with
 * «Me vonesë» when late, the name and what it is; who answers for it and
 * its planned dates (with the days past them); the rest of its details
 * under «Më shumë për fazën». On the right the progress box.
 */
const Hero = ({
  detail,
  phase,
  capabilities,
  onAllReports,
}: {
  detail: ProjectDetail;
  phase: PhaseView;
  capabilities: TerreniCapabilities;
  onAllReports: () => void;
}) => {
  const p = phase.progress;
  const isPara = phase.section === 'para';
  const late = lateDays(phase, detail.today);
  const date = isPara
    ? phase.actualEnd
      ? `Kryer më ${formatDayYear(phase.actualEnd)}`
      : p.status === 'ne_pune'
        ? 'Në punë'
        : 'Pa afat të caktuar'
    : phase.planStart && phase.planEnd
      ? `${formatDay(phase.planStart)} – ${formatDayYear(phase.planEnd)}`
      : '—';
  return (
    <TCard padding={false} as='section' aria-label={`Faza ${phase.nr}`}>
      <div className='grid items-start gap-6 p-5 sm:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[minmax(220px,26%)_minmax(0,1fr)]'>
        <SketchBox
          id={phase.code}
          title={phase.title}
          className='aspect-[6/5] max-h-[300px] w-full rounded-[16px] max-sm:max-h-[200px]'
          dim={p.status === 'nuk_aplikohet'}
          zoom
        />
        <div className='min-w-0'>
          {/* The name with what it is, and beside it how far it is. */}
          <div className='grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_260px]'>
            <div className='min-w-0'>
              <div className='flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-secondary'>
                <span>Faza {phase.nr}</span>
                {late > 0 ? (
                  <Chip tone='danger'>Me vonesë</Chip>
                ) : (
                  <Chip tone={statusChipTone(phase)}>{statusLabel(phase)}</Chip>
                )}
                {phase.documentNote && (
                  <Tag kind='opt'>{phase.documentNote}</Tag>
                )}
                {phase.isSequential && (
                  <span className='inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-[11.5px] font-semibold text-secondary'>
                    <IconList size={13} aria-hidden /> radhë e detyrueshme
                  </span>
                )}
              </div>
              <h2 className='mt-1.5 text-[22px] font-extrabold leading-tight tracking-tightest text-default'>
                {phase.title}
              </h2>
              {phase.subtitle && (
                <p className='mt-1 text-sm leading-snug text-secondary'>
                  {phase.subtitle}
                </p>
              )}
            </div>
            {p.status !== 'nuk_aplikohet' && (
              <ProgressBox phase={phase} onAllReports={onAllReports} />
            )}
          </div>
          {/* Who answers for it and when, in one row. */}
          <div className='mt-5 grid grid-cols-2 gap-x-5 gap-y-3 border-t border-line pt-4 lg:grid-cols-[minmax(0,1fr)_260px]'>
            <Fact label='Përgjegjësi'>
              {phase.responsible.text ?? '—'}{' '}
              {phase.responsible.isProposal && <Tag kind='prop' />}
              {phase.responsible.helper && (
                <span className='block text-sm font-normal text-secondary'>
                  Ndihmës: {phase.responsible.helper.fullName}
                </span>
              )}
              {/* Once the plan names a person, only Fazat changes it. */}
              {capabilities.manage && !phase.responsible.user && (
                <ResponsibleEditor
                  projectId={detail.project.id}
                  phase={phase}
                />
              )}
            </Fact>
            <Fact label={isPara ? 'Data' : 'Afati i planifikuar'}>
              {date}
              {late > 0 && (
                <span className='mt-0.5 block text-xs font-semibold text-danger-fg'>
                  {late} ditë pas afatit
                </span>
              )}
            </Fact>
          </div>
        </div>
      </div>
    </TCard>
  );
};

/**
 * Why the phase matters and its details (unit, reference, option): under
 * the work, so the phase card stays as on the design.
 */
const AboutCard = ({ phase }: { phase: PhaseView }) => {
  const p = phase.progress;
  const isPara = phase.section === 'para';
  return (
    <TCard padding={false} className='px-5 py-4'>
      <Eyebrow>Rreth fazës</Eyebrow>
      <WhyBox phase={phase} />
      <div className='mt-3 grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-x-[18px] gap-y-3'>
        <Fact label='Njësia e raportimit'>
          {isUnitPhase(phase) && p.target !== null ? (
            <>
              {p.unitLabel ?? p.unitCode}{' '}
              <span className='text-xs font-normal text-tertiary'>
                · objektivi {formatQty(p.target)} {p.unitCode}
                {phase.progressRule === 'unit_first_step'
                  ? ' · inspektimet për fushë'
                  : ''}
              </span>
            </>
          ) : phase.guide?.isChecklist ? (
            'Lista e hapave (✓ për çdo hap)'
          ) : isRoofPhase(phase) &&
            phase.reportingUnitText &&
            phase.reportingUnitText !== 'Listë kontrolli' ? (
            phase.reportingUnitText
          ) : phase.steps.length ? (
            'Lista e hapave (✓ për çdo nënfazë)'
          ) : (
            'Faza shënohet e kryer si tërësi'
          )}
        </Fact>
        <Fact label='Ref. në dokument'>
          <span className='tabular-nums'>{phase.ref}</span>{' '}
          <span className='text-xs font-normal text-tertiary'>
            ·{' '}
            {isPara
              ? 'Para terrenit'
              : isRoofPhase(phase)
                ? 'Implementimi (7)'
                : 'Implementimi (8)'}
          </span>
        </Fact>
        {phase.optionKey && (
          <Fact label='Opsionale'>
            {p.applicable ? (
              <Chip tone='success'>Aktive për këtë projekt</Chip>
            ) : (
              <>
                <Chip tone='soft'>Nuk aplikohet</Chip>{' '}
                <span className='text-xs font-normal text-tertiary'>
                  ndrysho te Plani
                </span>
              </>
            )}
          </Fact>
        )}
      </div>
    </TCard>
  );
};

// ---------- Progress ----------

/**
 * «Plani kundrejt sot»: how many days past the plan (or "brenda planit"),
 * then the plan as a navy bar from its start to its deadline, the days
 * past it hatched red up to today, and the pace, what is left and the
 * forecast in one line. Field phases with a plan only.
 */
const PlanCard = ({ phase, today }: { phase: PhaseView; today: string }) => {
  const p = phase.progress;
  const t0 = phase.planStart;
  const t1 = phase.planEnd;
  if (phase.section !== 'terren' || !t0 || !t1) return null;
  const done = p.status === 'kryer';
  const unit = isUnitPhase(phase) && p.target !== null;
  const fc = done ? null : p.forecastDate;
  const late = lateDays(phase, today);
  const end = [t1, today, fc ?? t1].sort().slice(-1)[0] ?? t1;
  const span = Math.max(1, daysBetween(t0, end));
  const pos = (iso: string) =>
    Math.min(100, Math.max(0, (daysBetween(t0, iso) / span) * 100));
  const planW = pos(t1);
  const unitCode = p.unitCode ?? '';
  const facts = [
    unit && p.rate7d ? `Ritmi ${formatRate(p.rate7d, unitCode)}` : null,
    remainingText(phase),
    fc
      ? `parashikimi ${formatDay(fc)}${p.forecastLate ? '' : ' · brenda planit'}`
      : !done && today >= t0
        ? 'parashikimi del pas raporteve të para'
        : null,
  ].filter(Boolean);

  return (
    <TCard padding={false} className='px-5 py-4'>
      <div className='grid items-center gap-x-6 gap-y-3 md:grid-cols-[170px_minmax(0,1fr)]'>
        <div>
          <Eyebrow>Plani kundrejt sot</Eyebrow>
          <div
            className={cx(
              'mt-1 text-xl font-extrabold tabular-nums',
              done || (!late && today >= t0)
                ? 'text-success-fg'
                : late
                  ? 'text-danger-fg'
                  : 'text-default',
            )}
          >
            {done
              ? 'E kryer'
              : late
                ? `+${late} ditë`
                : today < t0
                  ? relativeDays(today, t0)
                  : 'Brenda planit'}
          </div>
        </div>
        <div className='min-w-0' title={facts.join(' · ') || undefined}>
          <div
            className='relative h-2.5 rounded-full bg-surface-muted'
            role='img'
            aria-label={`Plani ${formatDay(t0)} – ${formatDay(t1)}${late ? `, ${late} ditë vonesë` : ''}${facts.length ? ` · ${facts.join(' · ')}` : ''}`}
          >
            <span
              className={cx(
                'absolute inset-y-0 left-0 rounded-full',
                done ? 'bg-success-solid' : 'bg-navy-fg',
              )}
              style={{ width: `${planW}%` }}
            />
            {late > 0 && (
              <span
                className='absolute inset-y-0 rounded-r-full'
                style={{
                  left: `${planW}%`,
                  width: `${pos(today) - planW}%`,
                  backgroundImage:
                    'repeating-linear-gradient(135deg, rgb(var(--c-danger-solid)) 0 3px, transparent 3px 7px)',
                }}
              />
            )}
          </div>
          {/* Each date under its own place on the bar. */}
          <div className='relative mt-1.5 h-4 text-[11.5px] text-secondary'>
            <span className='absolute left-0 whitespace-nowrap'>
              <b className='font-semibold text-default'>{formatDay(t0)}</b> ·
              fillimi
            </span>
            <span
              className={cx(
                'absolute whitespace-nowrap',
                planW > 85 ? 'right-0' : '-translate-x-full',
              )}
              style={planW > 85 ? undefined : { left: `${planW}%` }}
            >
              <b className='font-semibold text-default'>{formatDay(t1)}</b> ·
              afati
            </span>
            {today > t1 && !done && planW <= 85 && (
              <span
                className={cx(
                  'absolute right-0 whitespace-nowrap',
                  late ? 'text-danger-fg' : undefined,
                )}
              >
                <b className='font-semibold'>{formatDay(today)}</b> · sot
              </span>
            )}
          </div>
        </div>
      </div>
    </TCard>
  );
};

// ---------- Problems ----------

const ProblemsCard = ({
  detail,
  phase,
  canResolve,
}: {
  detail: ProjectDetail;
  phase: PhaseView;
  canResolve: boolean;
}) => {
  const problems = detail.problems.filter(
    (pr) => pr.phaseCode === phase.code && pr.status === 'HAPUR',
  );
  const resolve = useResolveProblem();
  const [resolving, setResolving] = useState<number | null>(null);
  const [resolution, setResolution] = useState('');
  if (problems.length === 0) return null;
  return (
    <TCard padding={false}>
      <div className='px-5 pt-[18px]'>
        <TCardHeader
          title={`Probleme të hapura (${problems.length})`}
          action={
            <Chip tone='warning' icon={IconAlertTriangle}>
              kërkon vendim
            </Chip>
          }
        />
      </div>
      <div className='mt-2'>
        {problems.map((problem) => (
          <div
            key={problem.id}
            className='grid grid-cols-[20px_1fr] items-start gap-3 border-t border-line px-5 py-3 sm:grid-cols-[20px_1fr_auto]'
          >
            <IconAlertTriangle
              size={18}
              aria-hidden
              className='text-warning-fg'
            />
            <div className='text-[13.5px] text-default'>
              {problem.text}
              <div className='text-xs text-secondary'>
                {formatDay(problem.openedAt.slice(0, 10))} ·{' '}
                {relativeDays(detail.today, problem.openedAt.slice(0, 10))}
              </div>
            </div>
            {canResolve && (
              <Button
                size='xs'
                variant='default'
                className='col-start-2 justify-self-start sm:col-start-3'
                onClick={() => {
                  setResolution('');
                  setResolving(problem.id);
                }}
              >
                Zgjidh
              </Button>
            )}
          </div>
        ))}
      </div>
      <Modal
        opened={resolving !== null}
        onClose={() => setResolving(null)}
        title='Zgjidh problemin'
        size='sm'
      >
        <Textarea
          label='Si u zgjidh'
          placeholder='p.sh. pila u zhvendos 30 cm sipas Rronit'
          autosize
          minRows={3}
          value={resolution}
          onChange={(e) => setResolution(e.currentTarget.value)}
          data-autofocus
        />
        <div className='mt-4 flex justify-end gap-2'>
          <Button variant='default' onClick={() => setResolving(null)}>
            Anulo
          </Button>
          <Button
            disabled={!resolution.trim()}
            loading={resolve.isPending}
            onClick={() =>
              resolving !== null &&
              resolve.mutate(
                { problemId: resolving, resolution: resolution.trim() },
                { onSuccess: () => setResolving(null) },
              )
            }
          >
            Shëno të zgjidhur
          </Button>
        </div>
      </Modal>
    </TCard>
  );
};

// ---------- Steps ----------

export const StepRow = ({
  step,
  onOpen,
  roof = false,
}: {
  step: StepView;
  onOpen: (step: StepView) => void;
  /** A roof sub-phase: its own tags (Pyetje, the condition, "Vend i lirë"). */
  roof?: boolean;
}) => {
  const unit = step.kind === 'unit' && step.target !== null;
  let right: ReactNode;
  if (!step.applicable) {
    right = <Chip tone='soft'>Nuk aplikohet</Chip>;
  } else if (unit) {
    right = (
      <div className='sm:text-right'>
        <b className='block text-[13.5px] font-bold tabular-nums text-default'>
          {formatQty(step.doneQty)} / {formatQty(step.target ?? 0)}{' '}
          {step.unit?.code}
        </b>
        <Bar
          pct={step.pct}
          thin
          tone={step.pct >= 1 ? 'success' : 'primary'}
          className='mt-1.5'
        />
        <span className='block text-[11.5px] text-secondary'>
          {formatPct(step.pct)} ·{' '}
          {step.pct >= 1
            ? 'e kryer'
            : step.doneQty > 0
              ? 'në punë'
              : 'pa filluar'}
        </span>
      </div>
    );
  } else {
    right = (
      <div className='flex items-center gap-2.5 sm:justify-end'>
        <span className='text-[11.5px] text-secondary'>
          {step.isDone
            ? 'e kryer'
            : step.isEditableSlot
              ? 'vend i lirë'
              : 'pa kryer'}
        </span>
        <span
          className={cx(
            'grid h-[26px] w-[26px] place-items-center rounded-[7px] border-2',
            step.isDone
              ? 'border-success-solid bg-success-solid text-white'
              : 'border-line-strong',
          )}
        >
          {step.isDone && <IconCheck size={15} aria-hidden />}
        </span>
      </div>
    );
  }
  return (
    <button
      type='button'
      onClick={() => onOpen(step)}
      className={cx(
        'grid w-full grid-cols-[56px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2 border-t border-line px-5 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:grid-cols-[72px_minmax(0,1fr)_150px_20px]',
        !step.applicable && 'opacity-50',
      )}
    >
      <SketchBox
        id={step.code}
        className='h-[42px] w-[56px] rounded-[10px] sm:h-[54px] sm:w-[72px]'
        dim={!step.applicable}
      />
      <div className='min-w-0'>
        <div className='flex flex-wrap items-center gap-2 text-[13.5px] font-bold leading-tight text-default'>
          <span className='rounded-md bg-surface-muted px-1.5 py-px font-mono text-xs font-semibold text-secondary'>
            {step.nr}
          </span>
          <span>{step.title}</span>
          {step.documentNote && <Tag kind='opt'>{step.documentNote}</Tag>}
          {step.isQuestion && <Tag kind='ask' />}
          {step.conditionTag && <Tag kind='cond'>{step.conditionTag}</Tag>}
          {step.isEngineerCheck && <Tag kind='ctl' />}
          {step.isEditableSlot && (
            <Tag kind='opt'>{roof ? FREE_SLOT_TAG : 'editueshme'}</Tag>
          )}
        </div>
        {step.description && (
          <div className='mt-0.5 line-clamp-2 text-[12.5px] text-secondary'>
            {step.description}
          </div>
        )}
      </div>
      <div className='col-start-2 min-w-0 sm:col-start-3'>{right}</div>
      <IconChevronRight
        size={18}
        aria-hidden
        className='hidden text-tertiary sm:block'
      />
    </button>
  );
};

const StepsCard = ({
  phase,
  capabilities,
  onOpenStep,
}: {
  phase: PhaseView;
  capabilities: TerreniCapabilities;
  onOpenStep: (step: StepView) => void;
}) => {
  const notify = useNotification();
  const roof = isRoofPhase(phase);
  // The proposed steps of a checklist guide have their own card.
  const steps = phase.steps.filter((s) => !s.isGuide);
  const applicable = steps.filter((s) => s.applicable);
  const done = applicable.filter((s) =>
    s.kind === 'check' ? s.isDone : s.pct >= 1,
  ).length;
  const allUnit =
    applicable.length > 0 && applicable.every((s) => s.kind === 'unit');
  const count = steps.length
    ? allUnit && !done && !roof
      ? ` (${applicable.length} hapa)`
      : ` (${done} nga ${applicable.length})`
    : '';
  const p = phase.progress;
  const unit = isUnitPhase(phase) && p.target !== null;
  const addButton = capabilities.manage && (
    <button
      type='button'
      onClick={() => notify.error(NOT_YET, 'Shto nënfazë')}
      className='inline-flex items-center gap-2 text-sm font-semibold text-primary-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
    >
      <IconPlus size={16} aria-hidden /> Shto nënfazë
    </button>
  );

  return (
    <TCard padding={false}>
      <div className='px-5 pt-[18px]'>
        <TCardHeader
          title={`Nënfazat${count}`}
          sub={
            phase.isSequential
              ? roof
                ? 'Radha është e detyrueshme: hapi tjetër fillon kur i pari është kryer për fushën.'
                : 'Radha është e detyrueshme: hapi tjetër fillon kur i pari është kryer për tabelën / segmentin.'
              : steps.length
                ? phase.guide && !phase.guide.isChecklist && phase.code === 'P6'
                  ? 'Grupet e materialit, siç janë në dokumentin e inxhinierit.'
                  : 'Siç janë në dokumentin e inxhinierit.'
                : 'Dokumenti nuk ka nënfaza për këtë fazë.'
          }
          action={
            phase.isSequential ? (
              <span className='inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-[11.5px] font-semibold text-secondary'>
                <IconList size={13} aria-hidden /> 1 → {steps.length}
              </span>
            ) : undefined
          }
        />
      </div>
      {steps.length === 0 ? (
        <div className='px-5 pb-5 pt-4'>
          <Banner tone='info' className='mb-3'>
            {unit ? (
              <>
                Faza raportohet si tërësi, në <b>{p.unitCode}</b> (
                {formatQty(p.doneQty)} / {formatQty(p.target ?? 0)}).{' '}
              </>
            ) : (
              'Faza shënohet e kryer si tërësi. '
            )}
            Inxhinieri mund të shtojë nënfaza kur të dojë.
          </Banner>
          {addButton}
        </div>
      ) : (
        <div className='mt-3'>
          {steps.map((step) => (
            <StepRow
              key={step.code}
              step={step}
              onOpen={onOpenStep}
              roof={roof}
            />
          ))}
          {addButton && (
            <div className='border-t border-line px-5 py-3.5'>{addButton}</div>
          )}
        </div>
      )}
    </TCard>
  );
};

// ---------- Engineer checks ----------

const CheckRow = ({
  check,
  phase,
  projectId,
  capabilities,
}: {
  check: CheckView;
  phase: PhaseView;
  projectId: number;
  capabilities: TerreniCapabilities;
}) => {
  const set = useSetCheck(projectId);
  const decide = useDecideCheck();
  const proposal = check.proposalStatus === 'propozim';
  const box = (
    <span
      className={cx(
        'grid h-6 w-6 place-items-center rounded-[7px] border-2 text-white',
        check.isDone
          ? 'border-success-solid bg-success-solid'
          : 'border-line-strong',
      )}
    >
      {check.isDone && <IconCheck size={14} aria-hidden />}
    </span>
  );
  return (
    <div className='grid grid-cols-[26px_minmax(0,1fr)] items-start gap-3 border-t border-line px-5 py-3 sm:grid-cols-[26px_minmax(0,1fr)_auto]'>
      {capabilities.review && phase.progress.applicable ? (
        <button
          type='button'
          role='checkbox'
          aria-checked={check.isDone}
          aria-label={check.text}
          onClick={() =>
            set.mutate({ checkId: check.id, isDone: !check.isDone })
          }
          className='rounded-[7px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
        >
          {box}
        </button>
      ) : (
        box
      )}
      <div className='text-[13.5px] text-default'>
        {check.text}
        <div className='mt-0.5 text-[11.5px] text-secondary'>
          {proposal && (
            <>
              <Tag kind='prop' />{' '}
            </>
          )}
          {check.isDone
            ? `U krye${check.doneBy ? ` · ${check.doneBy.fullName}` : ''}`
            : 'pa kryer'}
        </div>
      </div>
      {proposal && capabilities.manage && (
        <div className='col-start-2 flex gap-1.5 sm:col-start-3'>
          <button
            type='button'
            disabled={decide.isPending}
            onClick={() =>
              decide.mutate({
                checkId: check.templateCheckId,
                status: 'MIRATUAR',
              })
            }
            className='rounded-lg bg-surface px-2.5 py-1 text-[11.5px] font-semibold text-secondary ring-1 ring-line hover:text-default hover:ring-line-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50'
          >
            Mirato
          </button>
          <button
            type='button'
            disabled={decide.isPending}
            onClick={() =>
              decide.mutate({
                checkId: check.templateCheckId,
                status: 'FSHIRE',
              })
            }
            className='rounded-lg bg-surface px-2.5 py-1 text-[11.5px] font-semibold text-secondary ring-1 ring-line hover:text-default hover:ring-line-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50'
          >
            Fshi
          </button>
        </div>
      )}
    </div>
  );
};

const ChecksCard = ({
  phase,
  projectId,
  capabilities,
  onMarkDone,
}: {
  phase: PhaseView;
  projectId: number;
  capabilities: TerreniCapabilities;
  /** «Shëno fazën të kryer», in the card's header. */
  onMarkDone?: () => void;
}) => {
  const notify = useNotification();
  const done = phase.checks.filter((c) => c.isDone).length;
  return (
    <TCard padding={false}>
      <div className='px-5 pt-[18px]'>
        <TCardHeader
          title={
            <span className='inline-flex items-center gap-2'>
              Kontrolli i inxhinierit
              <span className='rounded-full bg-surface-muted px-2 py-0.5 text-xs font-bold tabular-nums text-secondary'>
                {done} / {phase.checks.length}
              </span>
            </span>
          }
          action={
            onMarkDone ? (
              <Button
                size='xs'
                variant='default'
                leftSection={<IconCheck size={14} aria-hidden />}
                onClick={onMarkDone}
              >
                Shëno fazën të kryer
              </Button>
            ) : undefined
          }
          sub={
            <>
              Pikat e kontrollit para se faza të quhet e kryer.{' '}
              <Tag kind='prop' /> = nuk është në dokumentin e inxhinierit; Rroni
              e miraton ose e fshin.
            </>
          }
        />
      </div>
      <div className='mt-3'>
        {phase.checks.map((check) => (
          <CheckRow
            key={check.id}
            check={check}
            phase={phase}
            projectId={projectId}
            capabilities={capabilities}
          />
        ))}
        {capabilities.manage && (
          <div className='border-t border-line px-5 py-3'>
            <button
              type='button'
              onClick={() => notify.error(NOT_YET, 'Shto kontroll')}
              className='inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:text-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
            >
              <IconPlus size={16} aria-hidden /> Shto kontroll
            </button>
          </div>
        )}
      </div>
    </TCard>
  );
};

// ---------- Results, dependencies, risks ----------

const DepButton = ({
  code,
  detail,
  onPick,
}: {
  code: string;
  detail: ProjectDetail;
  onPick: (code: string) => void;
}) => {
  const target = detail.phases.find((p) => p.code === code);
  if (!target) return null;
  const status = target.progress.status;
  const DepIcon =
    status === 'kryer'
      ? IconCheck
      : status === 'ne_pune'
        ? IconPlayerPlay
        : IconClock;
  return (
    <button
      type='button'
      onClick={() => onPick(code)}
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full bg-surface px-[11px] py-[5px] text-[12.5px] font-semibold ring-1 ring-line hover:ring-line-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
        status === 'kryer' ? 'text-success-fg' : 'text-secondary',
      )}
    >
      <DepIcon size={13} aria-hidden />
      {target.nr} {target.shortTitle}
    </button>
  );
};

/**
 * A dependency as the roof pack words it ("7.3 Kabllot DC"). It opens the
 * phase whose number it starts with; a text without one is a plain chip.
 */
const DepText = ({
  text,
  detail,
  onPick,
}: {
  text: string;
  detail: ProjectDetail;
  onPick: (code: string) => void;
}) => {
  const nr = text.split(' ')[0];
  const target = detail.phases.find((p) => p.nr === nr);
  const chip =
    'inline-flex items-center gap-1.5 rounded-full bg-surface px-[11px] py-[5px] text-[12.5px] font-semibold ring-1 ring-line';
  if (!target) {
    return <span className={cx(chip, 'text-secondary')}>{text}</span>;
  }
  const status = target.progress.status;
  const DepIcon =
    status === 'kryer'
      ? IconCheck
      : status === 'ne_pune'
        ? IconPlayerPlay
        : IconClock;
  return (
    <button
      type='button'
      onClick={() => onPick(target.code)}
      className={cx(
        chip,
        'hover:ring-line-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
        status === 'kryer' ? 'text-success-fg' : 'text-secondary',
      )}
    >
      <DepIcon size={13} aria-hidden />
      {text}
    </button>
  );
};

// ---------- Mark done ----------

const MarkDoneModal = ({
  phase,
  projectId,
  opened,
  onClose,
}: {
  phase: PhaseView;
  projectId: number;
  opened: boolean;
  onClose: () => void;
}) => {
  const set = useSetPhaseStatus(projectId);
  const [reason, setReason] = useState('');
  const blockers = phase.progress.blockers;
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title='Shëno fazën të kryer'
      size='md'
    >
      <p className='text-sm text-default'>
        Faza {phase.nr} · {phase.shortTitle} shënohet e kryer dhe hapat e
        projektit që lidhen me të shënohen vetë.
      </p>
      {blockers.length > 0 && (
        <Banner tone='warn' className='mt-3'>
          <b>Faza nuk i plotëson kushtet:</b>
          <ul className='mt-1 list-disc pl-4'>
            {blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </Banner>
      )}
      {blockers.length > 0 && (
        <Textarea
          className='mt-3'
          label='Arsyeja për ta mbyllur gjithsesi'
          placeholder='Shkruani pse mbyllet faza pa i plotësuar kushtet (ruhet në auditim)'
          autosize
          minRows={2}
          value={reason}
          onChange={(e) => setReason(e.currentTarget.value)}
        />
      )}
      <div className='mt-4 flex justify-end gap-2'>
        <Button variant='default' onClick={onClose}>
          Anulo
        </Button>
        <Button
          loading={set.isPending}
          disabled={blockers.length > 0 && !reason.trim()}
          onClick={() =>
            set.mutate(
              {
                code: phase.code,
                status: 'KRYER',
                reason: reason.trim() || null,
              },
              { onSuccess: onClose },
            )
          }
        >
          Shëno të kryer
        </Button>
      </div>
    </Modal>
  );
};

// ---------- The tab ----------

/**
 * The "Faza" tab: the hero of the picked phase, its progress, the open
 * problems, the sub-steps, the engineer's checks, the documents it
 * produces (office phases), dependencies and risks, the field reports of
 * the phase and the two actions.
 */
const PhaseTab = ({
  detail,
  phase,
  capabilities,
  onPick,
  onOpenStep,
  onReport,
  onAllReports,
  onOpenReport,
}: PhaseTabProps) => {
  const p = phase.progress;
  const isPara = phase.section === 'para';
  const na = p.status === 'nuk_aplikohet';
  const [marking, setMarking] = useState(false);
  const reports = useTerreniReports(
    detail.project.id,
    { phase: phase.code, limit: 3 },
    !isPara,
  );
  const phaseReports = reports.data?.items ?? [];
  const total = reports.data?.total ?? phase.reportsCount;

  return (
    <div className='flex flex-col gap-4'>
      <Hero
        detail={detail}
        phase={phase}
        capabilities={capabilities}
        onAllReports={onAllReports}
      />

      {na ? (
        <Banner tone='info'>
          <b>Kjo fazë nuk aplikohet për këtë projekt.</b> Dokumenti e shënon “në
          rast nevoje”. Mund ta aktivizosh te Plani → Konfigurimi i projektit.
        </Banner>
      ) : (
        <PlanCard phase={phase} today={detail.today} />
      )}

      <ProblemsCard
        detail={detail}
        phase={phase}
        canResolve={capabilities.review}
      />

      {/* A checklist guide (roof 7.1, 7.7) stands in place of "Nënfazat". */}
      {!phase.guide?.isChecklist && (
        <StepsCard
          phase={phase}
          capabilities={capabilities}
          onOpenStep={onOpenStep}
        />
      )}

      <ChecksCard
        phase={phase}
        projectId={detail.project.id}
        capabilities={capabilities}
        onMarkDone={
          capabilities.manage && !na && p.status !== 'kryer'
            ? () => setMarking(true)
            : undefined
        }
      />

      {!isPara && (
        <PhaseMaterialCard
          projectId={detail.project.id}
          phaseCode={phase.code}
        />
      )}

      {!na && <PhaseNotes phase={phase} />}

      <GuideCard
        phase={phase}
        projectId={detail.project.id}
        capabilities={capabilities}
      />

      {phase.results.length > 0 && (
        <TCard>
          <TCardHeader
            title='Rezultati i fazës'
            sub='Dokumentet që duhet të ekzistojnë kur faza mbyllet'
          />
          <div className='mt-3 flex flex-wrap gap-2'>
            {phase.results.map((result) => (
              <span
                key={result.name}
                className='inline-flex items-center gap-2 rounded-[10px] bg-surface-muted px-3 py-2 text-[12.5px] font-semibold text-default ring-1 ring-line'
              >
                {p.status === 'kryer' ? (
                  <IconCheck
                    size={15}
                    aria-hidden
                    className='text-success-fg'
                  />
                ) : (
                  <IconFileText
                    size={15}
                    aria-hidden
                    className='text-primary-fg'
                  />
                )}
                {result.name}
                {result.isProposal && <Tag kind='prop' />}
              </span>
            ))}
          </div>
        </TCard>
      )}

      <AboutCard phase={phase} />

      {/* What has to be ready before, this phase, what it opens. */}
      <TCard>
        <TCardHeader
          title={
            <>
              Varësitë <Tag kind='prop' />
            </>
          }
          sub='Çfarë duhet të jetë gati para kësaj faze dhe çfarë hap ajo'
        />
        <div className='mt-3 grid items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)]'>
          <div className='rounded-[14px] p-3.5 ring-1 ring-line'>
            <Eyebrow className='mb-2'>Varet nga</Eyebrow>
            <div className='flex flex-wrap gap-2'>
              {phase.dependsOnText?.length ? (
                phase.dependsOnText.map((text) => (
                  <DepText
                    key={text}
                    text={text}
                    detail={detail}
                    onPick={onPick}
                  />
                ))
              ) : phase.dependsOn.length ? (
                phase.dependsOn.map((code) => (
                  <DepButton
                    key={code}
                    code={code}
                    detail={detail}
                    onPick={onPick}
                  />
                ))
              ) : (
                <span className='text-xs text-secondary'>
                  — fillimi i projektit
                </span>
              )}
            </div>
          </div>
          <IconArrowRight
            size={18}
            aria-hidden
            className='self-center text-tertiary max-md:mx-auto max-md:rotate-90'
          />
          <div className='rounded-[14px] bg-primary-soft p-3.5 ring-1 ring-primary/25'>
            <Eyebrow className='mb-1 !text-primary-fg'>Kjo fazë</Eyebrow>
            <div className='text-sm font-bold text-primary-fg'>
              {phase.nr} {phase.shortTitle}
            </div>
            <div className='mt-0.5 text-xs text-secondary'>
              {statusLabel(phase)}
              {phase.progress.status !== 'nuk_aplikohet' &&
                ` · ${Math.round(phase.progress.pct * 100)}%`}
            </div>
          </div>
          <IconArrowRight
            size={18}
            aria-hidden
            className='self-center text-tertiary max-md:mx-auto max-md:rotate-90'
          />
          <div className='rounded-[14px] p-3.5 ring-1 ring-line'>
            <Eyebrow className='mb-2'>Mundëson</Eyebrow>
            <div className='flex flex-wrap gap-2'>
              {phase.enablesText?.length ? (
                phase.enablesText.map((text) => (
                  <DepText
                    key={text}
                    text={text}
                    detail={detail}
                    onPick={onPick}
                  />
                ))
              ) : phase.enables.length ? (
                phase.enables.map((code) => (
                  <DepButton
                    key={code}
                    code={code}
                    detail={detail}
                    onPick={onPick}
                  />
                ))
              ) : (
                <span className='text-xs text-secondary'>
                  — mbyllja e projektit
                </span>
              )}
            </div>
          </div>
        </div>
      </TCard>

      {phase.risks.length > 0 && (
        <TCard>
          <TCardHeader
            title='Rreziqet'
            sub={
              <>
                Për çfarë duhet të jetë vigjilent ekipi <Tag kind='prop' />
              </>
            }
          />
          <ul className='mt-3 flex flex-col gap-2'>
            {phase.risks.map((risk) => (
              <li
                key={risk}
                className='flex items-start gap-2.5 text-[13.5px] text-default'
              >
                <IconAlertTriangle
                  size={16}
                  aria-hidden
                  className='mt-0.5 shrink-0 text-warning-fg'
                />
                <span>{risk}</span>
              </li>
            ))}
          </ul>
        </TCard>
      )}

      {!isPara && (
        <TCard padding={false}>
          <div className='px-5 pt-[18px]'>
            <TCardHeader
              title={`Raportet e fazës (${total})`}
              sub={
                total
                  ? 'Raportet nga terreni për këtë fazë'
                  : 'Ende nuk ka raporte nga terreni për këtë fazë.'
              }
              action={
                total ? (
                  <Button
                    size='xs'
                    variant='default'
                    rightSection={<IconArrowRight size={14} aria-hidden />}
                    onClick={onAllReports}
                  >
                    Të gjitha
                  </Button>
                ) : undefined
              }
            />
          </div>
          {phaseReports.length ? (
            <div className='mt-2'>
              {phaseReports.map((report) => (
                <ReportRow
                  key={report.id}
                  report={report}
                  today={detail.today}
                  onOpen={onOpenReport}
                />
              ))}
            </div>
          ) : (
            <div className='px-5 pb-5 pt-2'>
              <TEmpty icon={IconClipboardText} compact>
                Raporti i parë mbushet nga raportuesi i terrenit me butonin
                “Raporto për këtë fazë”.
              </TEmpty>
            </div>
          )}
        </TCard>
      )}

      {!isPara && capabilities.report && !na && p.status !== 'kryer' && (
        <Button
          size='md'
          leftSection={<IconClipboardText size={16} aria-hidden />}
          onClick={() => onReport(phase.code)}
        >
          Raporto për këtë fazë
        </Button>
      )}
      {capabilities.manage && (
        <MarkDoneModal
          phase={phase}
          projectId={detail.project.id}
          opened={marking}
          onClose={() => setMarking(false)}
        />
      )}
    </div>
  );
};

export default PhaseTab;
