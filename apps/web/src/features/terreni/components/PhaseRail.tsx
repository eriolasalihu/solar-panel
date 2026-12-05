import {
  IconAlertTriangle,
  IconCheck,
  IconChevronDown,
  IconCircleCheck,
  IconLock,
} from '@tabler/icons-react';
import { cx } from '@/components/common';
import { formatDay, formatPct } from '@/features/terreni/format';
import type {
  KulmGate,
  PhaseView,
  ProjectProgress,
} from '@/features/terreni/shared';
import { Bar, railLine, SketchBox, Tag } from '@/features/terreni/components';

type PhaseRailProps = {
  phases: PhaseView[];
  progress: ProjectProgress;
  activeCode: string | null;
  onPick: (code: string) => void;
  /** "Para terrenit" folded to its summary (null: folded when all done). */
  paraOpen: boolean | null;
  onTogglePara: () => void;
  /** A phone: one row that scrolls sideways instead of a column. */
  strip?: boolean;
  /** A roof project: the gate's own words (missing: the ground gate). */
  gate?: KulmGate | null;
};

const LINE_TONE = {
  muted: 'text-secondary',
  primary: 'text-primary-fg',
  good: 'text-success-fg',
  bad: 'text-danger-fg',
} as const;

const PhaseCard = ({
  phase,
  active,
  onPick,
  strip,
}: {
  phase: PhaseView;
  active: boolean;
  onPick: (code: string) => void;
  strip: boolean;
}) => {
  const p = phase.progress;
  const na = p.status === 'nuk_aplikohet';
  const line = railLine(phase);
  return (
    <button
      type='button'
      onClick={() => onPick(phase.code)}
      aria-current={active ? 'true' : undefined}
      className={cx(
        'relative grid w-full grid-cols-[64px_minmax(0,1fr)] items-center gap-3 rounded-[14px] border-[1.5px] border-transparent px-2.5 py-2 text-left transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        active && 'border-primary/40 bg-primary-soft hover:bg-primary-soft',
        active &&
          !strip &&
          'before:absolute before:-left-2.5 before:bottom-3 before:top-3 before:w-1 before:rounded before:bg-accent',
        na && 'opacity-55',
        strip && 'w-[228px] shrink-0',
      )}
    >
      <SketchBox
        id={phase.code}
        className='h-[50px] w-[64px] rounded-[10px]'
        dim={na}
      />
      <span className='min-w-0'>
        <span
          className={cx(
            'flex items-start gap-1.5 text-[13.5px] leading-tight',
            active ? 'text-primary-fg' : 'text-default',
          )}
        >
          <span className='shrink-0 font-medium'>{phase.nr}</span>
          <span className='line-clamp-2 min-w-0 font-bold'>
            {phase.shortTitle}
          </span>
          {phase.openProblems > 0 && (
            <IconAlertTriangle
              size={14}
              aria-label='Ka problem të hapur'
              className='mt-px shrink-0 text-warning-fg'
            />
          )}
        </span>
        <span className='mt-0.5 flex items-center justify-between gap-2 text-[11.5px]'>
          <span className={cx('truncate', LINE_TONE[line.tone])}>
            {line.text}
          </span>
          {!na && (
            <span className='shrink-0 font-semibold tabular-nums text-secondary'>
              {formatPct(p.pct)}
            </span>
          )}
        </span>
        {!na && (
          <Bar
            pct={p.pct}
            thin
            tone={p.status === 'kryer' ? 'success' : 'primary'}
            className='mt-1.5'
          />
        )}
      </span>
    </button>
  );
};

const SectionHead = ({
  title,
  count,
  open,
  onToggle,
}: {
  title: string;
  count: React.ReactNode;
  open?: boolean;
  onToggle?: () => void;
}) => {
  const inner = (
    <>
      <span className='text-[13px] font-bold text-default'>{title}</span>
      <span className='inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-secondary'>
        {count}
        {onToggle && (
          <IconChevronDown
            size={14}
            aria-hidden
            className={cx(
              'transition-transform motion-reduce:transition-none',
              open && 'rotate-180',
            )}
          />
        )}
      </span>
    </>
  );
  return onToggle ? (
    <button
      type='button'
      onClick={onToggle}
      aria-expanded={open}
      className='flex w-full items-center justify-between gap-2 rounded-lg px-2.5 pb-1.5 pt-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
    >
      {inner}
    </button>
  ) : (
    <div className='flex w-full items-center justify-between gap-2 px-2.5 pb-1.5 pt-2.5'>
      {inner}
    </div>
  );
};

/** The gate between the office and the field. */
export const GateCard = ({
  open,
  compact = false,
  gate,
}: {
  open: boolean;
  compact?: boolean;
  gate?: KulmGate | null;
}) => {
  // "Porta e terrenit e hapur — projekti i miratuar…": the part before
  // the dash is the bold head, as on the ground gate.
  const [head, ...rest] = (
    gate ? (open ? gate.textOpen : gate.textClosed) : ''
  ).split(' — ');
  return (
    <div
      className={cx(
        'flex items-center gap-2.5 rounded-xl border border-dashed border-line-strong bg-surface-muted px-3 py-2.5 text-xs text-secondary',
        compact && 'w-[228px] shrink-0 self-stretch',
      )}
    >
      {open ? (
        <IconCheck size={16} aria-hidden className='shrink-0 text-success-fg' />
      ) : (
        <IconLock size={16} aria-hidden className='shrink-0 text-warning-fg' />
      )}
      <span>
        {gate ? (
          <>
            <b className='text-default'>{head}</b>
            {rest.length ? ` — ${rest.join(' — ')}` : ''}
            {gate.isProposal && (
              <>
                {' '}
                <Tag kind='prop' />
              </>
            )}
          </>
        ) : open ? (
          <>
            <b className='text-default'>Porta e terrenit e hapur</b> — materiali
            në punishte dhe piketimi i kryer.
          </>
        ) : (
          <>
            <b className='text-default'>Porta e terrenit e mbyllur</b> — puna në
            terren fillon pas porosisë (6) dhe piketimit (7).
          </>
        )}
      </span>
    </div>
  );
};

/**
 * The left column of the blueprint view: "Para terrenit" (folded to one
 * green line once all 7 are done), the gate, "Në terren" with its 12
 * phases. On a phone the same cards run in a row that scrolls sideways.
 */
const PhaseRail = ({
  phases,
  progress,
  activeCode,
  onPick,
  paraOpen,
  onTogglePara,
  strip = false,
  gate,
}: PhaseRailProps) => {
  const para = phases.filter((p) => p.section === 'para');
  const terren = phases.filter((p) => p.section === 'terren');
  const allParaDone = progress.paraDone === progress.paraTotal;
  const activeIsPara = para.some((p) => p.code === activeCode);
  const open = paraOpen ?? (!allParaDone || activeIsPara);
  const piketimi = para.find((p) => p.code === 'P7')?.actualEnd ?? null;

  const paraCount = allParaDone ? (
    <span className='text-success-fg'>
      {progress.paraDone}/{progress.paraTotal} ✓
    </span>
  ) : (
    `${progress.paraDone}/${progress.paraTotal}`
  );
  const terrenCount = `${progress.terrenDone} / ${progress.terrenApplicable} të kryera · ${progress.terrenInProgress} në punë`;

  // Folded: one green box that says it all and opens the list.
  const summary = (
    <button
      type='button'
      onClick={onTogglePara}
      aria-expanded={false}
      className={cx(
        'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-success-fg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
        allParaDone
          ? 'bg-success-soft hover:bg-success-soft/70'
          : 'bg-surface-muted text-secondary hover:bg-surface-hover',
        strip ? 'w-[228px] shrink-0 self-stretch' : 'w-full',
      )}
    >
      <IconCircleCheck size={18} aria-hidden className='shrink-0' />
      <span className='min-w-0 flex-1'>
        <b className='block text-[13px] font-bold'>
          Para terrenit · {progress.paraDone} / {progress.paraTotal}
        </b>
        <span className='block truncate text-[11.5px]'>
          {progress.paraDone} faza të kryera
          {piketimi ? ` · piketimi ${formatDay(piketimi)}` : ''}
        </span>
      </span>
      <IconChevronDown size={16} aria-hidden className='shrink-0' />
    </button>
  );

  if (strip) {
    return (
      <nav
        aria-label='Fazat e projektit'
        className='rounded-[18px] bg-surface p-2 shadow-card ring-1 ring-line/80'
      >
        <div className='flex items-center justify-between gap-2 px-1 pb-1'>
          <SectionHead
            title='Para terrenit'
            count={paraCount}
            open={open}
            onToggle={onTogglePara}
          />
        </div>
        <div className='tr-strip -mx-2 flex gap-2 overflow-x-auto px-2 pb-2'>
          {open
            ? para.map((phase) => (
                <PhaseCard
                  key={phase.code}
                  phase={phase}
                  active={phase.code === activeCode}
                  onPick={onPick}
                  strip
                />
              ))
            : summary}
          <GateCard open={progress.gateOpen} compact gate={gate} />
        </div>
        <SectionHead title='Në terren' count={terrenCount} />
        <div className='tr-strip -mx-2 flex gap-2 overflow-x-auto px-2 pb-1'>
          {terren.map((phase) => (
            <PhaseCard
              key={phase.code}
              phase={phase}
              active={phase.code === activeCode}
              onPick={onPick}
              strip
            />
          ))}
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label='Fazat e projektit'
      className='tr-rail-scroll flex flex-col gap-1.5 rounded-[18px] bg-surface p-2.5 shadow-card ring-1 ring-line/80'
    >
      {open ? (
        <>
          <SectionHead
            title='Para terrenit'
            count={paraCount}
            open={open}
            onToggle={onTogglePara}
          />
          {para.map((phase) => (
            <PhaseCard
              key={phase.code}
              phase={phase}
              active={phase.code === activeCode}
              onPick={onPick}
              strip={false}
            />
          ))}
        </>
      ) : (
        summary
      )}
      {/* The gate only matters while it is still shut. */}
      {!progress.gateOpen && (
        <div className='mx-1.5 my-1.5'>
          <GateCard open={false} gate={gate} />
        </div>
      )}
      <SectionHead title='Në terren' count={terrenCount} />
      {terren.map((phase) => (
        <PhaseCard
          key={phase.code}
          phase={phase}
          active={phase.code === activeCode}
          onPick={onPick}
          strip={false}
        />
      ))}
    </nav>
  );
};

export default PhaseRail;
