import { Box, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
  type Icon,
} from '@tabler/icons-react';
import { useContext, useId, useState, type ReactNode } from 'react';
import { cx } from '@/components/common';
import {
  CONTROL_TAG,
  PROPOSAL_TAG,
  QUESTION_TAG,
} from '@/features/terreni/shared';
import {
  atlasFigureUrl,
  AtlasModal,
  atlasSheet,
} from '@/features/terreni/atlas';
import { Sketch, SketchTemplateContext } from '@/features/terreni/sketches';
import { formatPct } from '@/features/terreni/format';

// The small pieces every Terreni screen is built from, after the
// prototype's .chip, .tag-*, .bar, .ring, .banner, .thumb and .eyebrow,
// drawn with the app's tokens.

// ---------- Chip ----------

export type ChipTone =
  | 'default'
  | 'soft'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'ink'
  | 'live';

const CHIP: Record<ChipTone, string> = {
  default: 'bg-surface text-default ring-1 ring-line',
  soft: 'bg-surface-muted text-secondary',
  primary: 'bg-primary-soft text-primary-fg',
  success: 'bg-success-soft text-success-fg',
  warning: 'bg-warning-soft text-warning-fg',
  danger: 'bg-danger-soft text-danger-fg',
  ink: 'bg-navy-fg text-canvas',
  live: 'bg-surface text-default ring-1 ring-line',
};

/** A pill of a few words: a type, a status, a count. */
export const Chip = ({
  tone = 'default',
  icon: ChipIcon,
  children,
  className,
}: {
  tone?: ChipTone;
  icon?: Icon;
  children: ReactNode;
  className?: string;
}) => (
  <span
    className={cx(
      'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-tight',
      CHIP[tone],
      className,
    )}
  >
    {tone === 'live' && (
      <span
        aria-hidden
        className='h-[7px] w-[7px] shrink-0 rounded-full bg-success-solid'
      />
    )}
    {ChipIcon && <ChipIcon size={14} aria-hidden className='shrink-0' />}
    <span className='min-w-0 truncate'>{children}</span>
  </span>
);

/** "Drejtpërdrejt": the screen updates by itself. */
export const LiveChip = ({ live = true }: { live?: boolean }) => (
  <Chip tone={live ? 'live' : 'soft'}>
    {live ? 'Drejtpërdrejt' : 'Rifreskohet çdo 30 s'}
  </Chip>
);

// ---------- Tags ----------

type TagKind = 'prop' | 'ctl' | 'opt' | 'ask' | 'cond';

const TAG: Record<TagKind, string> = {
  prop: 'bg-warning-soft text-warning-fg',
  ctl: 'bg-primary-soft text-primary-fg',
  // PYETJE: an open question for the engineer (roof template).
  ask: 'bg-surface text-navy-fg border border-dashed border-navy-fg/50',
  // A condition from the document: "nëse ndryshon".
  cond: 'bg-surface-muted text-secondary normal-case tracking-normal',
  opt: 'bg-surface-muted text-secondary ring-1 ring-inset ring-line-strong [--tw-ring-color:transparent] border border-dashed border-line-strong',
};

/** PROPOZIM (not in the engineer's document), KONTROLL, or an "në rast nevoje" note. */
export const Tag = ({
  kind,
  children,
  className,
}: {
  kind: TagKind;
  children?: ReactNode;
  className?: string;
}) => (
  <span
    className={cx(
      'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 align-middle text-[10.5px] font-bold uppercase leading-tight tracking-wide',
      TAG[kind],
      className,
    )}
  >
    {children ??
      (kind === 'prop'
        ? PROPOSAL_TAG
        : kind === 'ctl'
          ? CONTROL_TAG
          : kind === 'ask'
            ? QUESTION_TAG
            : '')}
  </span>
);

// ---------- Bars and the ring ----------

export type BarTone = 'ink' | 'primary' | 'success';

const BAR: Record<BarTone, string> = {
  ink: 'bg-navy-fg',
  primary: 'bg-primary',
  success: 'bg-success-solid',
};

/** A progress bar; `pct` 0–1. */
export const Bar = ({
  pct,
  tone = 'ink',
  thin = false,
  className,
  label,
}: {
  pct: number;
  tone?: BarTone;
  thin?: boolean;
  className?: string;
  /** For screen readers; omit when the number is printed beside it. */
  label?: string;
}) => (
  <span
    role={label ? 'progressbar' : undefined}
    aria-label={label}
    aria-valuenow={label ? Math.round(pct * 100) : undefined}
    aria-valuemin={label ? 0 : undefined}
    aria-valuemax={label ? 100 : undefined}
    className={cx(
      'relative block w-full overflow-hidden rounded-full bg-line',
      thin ? 'h-[5px]' : 'h-[7px]',
      className,
    )}
  >
    <span
      className={cx(
        'tr-bar-fill absolute inset-y-0 left-0 rounded-full',
        BAR[tone],
      )}
      style={{ width: `${Math.round(Math.min(1, Math.max(0, pct)) * 100)}%` }}
    />
  </span>
);

/** The project's progress ring: the percentage and "9/19 faza". */
export const ProgressRing = ({
  pct,
  done,
  total,
  small = false,
  onDark = false,
  unit = 'faza',
}: {
  pct: number;
  done: number;
  total: number;
  /** What is counted: "faza" by default. */
  unit?: string;
  /** 52px with the percentage only, for a compact header. */
  small?: boolean;
  /** On the navy hero: a light track and light numbers. */
  onDark?: boolean;
}) => {
  const r = 44;
  const c = 2 * Math.PI * r;
  // The big ring is drawn in segments: the fill shows through a dashed mask.
  const maskId = `ring-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const dash = small ? undefined : `${(c / 20) * 0.72} ${(c / 20) * 0.28}`;
  return (
    <div
      className={cx(
        'relative grid shrink-0 place-items-center',
        small ? 'h-[52px] w-[52px]' : 'h-[104px] w-[104px]',
      )}
      role='img'
      aria-label={`${formatPct(pct)} · ${done} nga ${total} ${unit}`}
    >
      <svg
        viewBox='0 0 104 104'
        className='absolute inset-0 h-full w-full -rotate-90'
      >
        {dash && (
          <defs>
            <mask id={maskId}>
              <circle
                cx='52'
                cy='52'
                r={r}
                fill='none'
                stroke='white'
                strokeWidth={10}
                strokeDasharray={dash}
              />
            </mask>
          </defs>
        )}
        <circle
          cx='52'
          cy='52'
          r={r}
          fill='none'
          stroke={
            onDark ? 'rgb(var(--c-on-navy) / 0.16)' : 'rgb(var(--c-line))'
          }
          strokeWidth={small ? 12 : 10}
          strokeDasharray={dash}
        />
        <circle
          mask={dash ? `url(#${maskId})` : undefined}
          className='tr-ring-fill'
          cx='52'
          cy='52'
          r={r}
          fill='none'
          stroke='rgb(var(--c-success-solid))'
          strokeWidth={small ? 12 : 10}
          strokeLinecap={small ? 'round' : 'butt'}
          strokeDasharray={`${c * Math.min(1, Math.max(0, pct))} ${c}`}
        />
      </svg>
      <div className='text-center leading-none'>
        <b
          className={cx(
            'font-extrabold tracking-tightest tabular-nums',
            onDark ? 'text-on-navy' : 'text-default',
            small ? 'text-[13px]' : 'text-2xl',
          )}
        >
          {Math.round(pct * 100)}
          <span className={small ? 'text-[9px]' : 'text-[13px]'}>%</span>
        </b>
        {!small && (
          <small
            className={cx(
              'mt-1 block text-[10px] font-semibold uppercase tracking-wide',
              onDark ? 'text-on-navy/70' : 'text-secondary',
            )}
          >
            {done}/{total} {unit}
          </small>
        )}
      </div>
    </div>
  );
};

// ---------- Banner ----------

export type BannerTone = 'info' | 'warn' | 'bad' | 'good';

const BANNER: Record<BannerTone, { box: string; icon: Icon }> = {
  info: { box: 'bg-info-soft text-info-fg', icon: IconInfoCircle },
  warn: { box: 'bg-warning-soft text-warning-fg', icon: IconAlertTriangle },
  bad: { box: 'bg-danger-soft text-danger-fg', icon: IconAlertTriangle },
  good: { box: 'bg-success-soft text-success-fg', icon: IconCircleCheck },
};

/** A tinted line of text with its icon, as the prototype's .banner. */
export const Banner = ({
  tone = 'info',
  icon,
  children,
  className,
  role,
}: {
  tone?: BannerTone;
  icon?: Icon | null;
  children: ReactNode;
  className?: string;
  role?: 'alert' | 'status';
}) => {
  const BannerIcon = icon === undefined ? BANNER[tone].icon : icon;
  return (
    <Box
      role={role}
      className={cx(
        'flex items-start gap-3 rounded-[14px] px-[18px] py-3.5 text-[13.5px] leading-snug',
        BANNER[tone].box,
        className,
      )}
    >
      {BannerIcon && (
        <BannerIcon size={18} aria-hidden className='mt-px shrink-0' />
      )}
      <div className='min-w-0 flex-1'>{children}</div>
    </Box>
  );
};

// ---------- Small text pieces ----------

/** A small uppercase overline ("PËRGJEGJËSI"). */
export const Eyebrow = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <Text
    component='div'
    className={cx(
      'text-[11px] font-semibold uppercase tracking-[0.1em] text-tertiary',
      className,
    )}
  >
    {children}
  </Text>
);

/**
 * A sketch in a rounded box (the rail's thumbnail, a hero's art). When the
 * technical atlas has a sheet for the code, its main drawing (Fig. 1) is
 * shown: a small thumbnail is filled by it; a `zoom` box takes the
 * drawing's own shape, so it shows whole with nothing around it, and opens
 * the whole sheet (AtlasModal). Codes without a sheet keep the SVG sketch.
 */
export const SketchBox = ({
  id,
  className,
  title,
  dim = false,
  zoom = false,
}: {
  id: string;
  className?: string;
  title?: string;
  dim?: boolean;
  zoom?: boolean;
}) => {
  const template = useContext(SketchTemplateContext);
  const [open, setOpen] = useState(false);
  const main = atlasSheet(id, template)?.figs[0];
  const box = cx(
    'block overflow-hidden rounded-lg',
    !(zoom && main) && 'bg-surface-muted',
    dim && 'grayscale',
    className,
  );
  if (!main) {
    return (
      <span className={box}>
        <Sketch id={id} title={title} className='tr-sketch' />
      </span>
    );
  }
  const art = (
    <img
      src={atlasFigureUrl(id, main, template)}
      alt={title ?? ''}
      width={main.w}
      height={main.h}
      loading='lazy'
      draggable={false}
      className={cx(
        'block h-full w-full',
        zoom ? 'object-contain' : 'object-cover',
      )}
    />
  );
  if (!zoom) {
    return <span className={box}>{art}</span>;
  }
  return (
    <>
      <button
        type='button'
        aria-label={`Hap skicat teknike${title ? `: ${title}` : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={cx(box, 'cursor-zoom-in border-0 p-0 text-left')}
        // The drawing's own proportions win over the caller's box shape.
        style={{ aspectRatio: `${main.w} / ${main.h}`, maxHeight: 'none' }}
      >
        {art}
      </button>
      <AtlasModal
        code={id}
        template={template}
        opened={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
};

/** The card every block of a Terreni screen sits in (18px corners). */
export const TCard = ({
  children,
  className,
  padding = true,
  as: Component = 'div',
  ...rest
}: {
  children: ReactNode;
  className?: string;
  padding?: boolean;
  as?: 'div' | 'section' | 'article';
  id?: string;
  'aria-labelledby'?: string;
  'aria-label'?: string;
}) => (
  <Component
    className={cx(
      'rounded-[18px] bg-surface shadow-card ring-1 ring-line/80',
      padding && 'px-5 py-4',
      className,
    )}
    {...rest}
  >
    {children}
  </Component>
);

/** A card's heading row: title (h3), a sentence, and the thing on the right. */
export const TCardHeader = ({
  title,
  sub,
  action,
  id,
}: {
  title: ReactNode;
  sub?: ReactNode;
  action?: ReactNode;
  id?: string;
}) => (
  <div className='flex flex-wrap items-start justify-between gap-3'>
    <div className='min-w-0'>
      <h3 id={id} className='text-[15.5px] font-bold text-default'>
        {title}
      </h3>
      {sub && <div className='mt-0.5 text-[12.5px] text-secondary'>{sub}</div>}
    </div>
    {action && <div className='shrink-0'>{action}</div>}
  </div>
);

/** A dashed empty box with an icon and a sentence. */
export const TEmpty = ({
  icon: EmptyIcon,
  children,
  compact = false,
}: {
  icon: Icon;
  children: ReactNode;
  compact?: boolean;
}) => (
  <div
    className={cx(
      'flex flex-col items-center gap-2.5 rounded-[18px] border-[1.5px] border-dashed border-line-strong text-center text-secondary',
      compact ? 'px-4 py-7' : 'px-5 py-12',
    )}
  >
    <span className='grid h-11 w-11 place-items-center rounded-xl bg-surface-muted'>
      <EmptyIcon size={20} aria-hidden />
    </span>
    <div className='text-[13.5px]'>{children}</div>
  </div>
);
