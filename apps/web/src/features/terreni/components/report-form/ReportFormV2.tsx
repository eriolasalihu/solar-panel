import {
  ActionIcon,
  Button,
  Checkbox,
  FileButton,
  NumberInput,
  Select,
  Textarea,
} from '@mantine/core';
import { useOnline } from '@/hooks/useOnline';
import {
  IconCamera,
  IconCheck,
  IconMinus,
  IconPlus,
  IconX,
} from '@tabler/icons-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useBlocker } from 'react-router-dom';
import { ConfirmModal, cx } from '@/components/common';
import useNotification from '@/hooks/useNotification';
import { firstName } from '@/utils';
import { formatDay, formatQty } from '@/features/terreni/format';
import {
  DEVICE_INFO,
  enqueueReport,
  newReportId,
  nextClientId,
  PHOTO_MAX_BYTES,
  type PreparedPhoto,
  preparePhoto,
  QUEUE_TEXT,
  type QueueScope,
} from '@/features/terreni/offline';
import {
  type CheckReportResult,
  type FormUnits,
  type FormUnitSet,
  type LineInput,
  minPhotosFor,
  type NoWorkReasonCode,
  type ProblemLevelCode,
  type ReporterPhaseCard,
  type ReportView,
  stepTag,
  type StepView,
  type SubmitReportInput,
  unitDisplay,
  unitShort,
  type Violation,
} from '@/features/terreni/shared';
import { useReporterHead } from '../reporter-home';
import { Banner } from '../ui';
import {
  completeLine,
  correctionPrefill,
  countsTaps,
  FORM_SECTIONS,
  formIssues,
  NO_WORK_LINK,
  NO_WORK_REASONS,
  PROBLEM_LEVELS,
  READY_LINE,
  type SummaryPart,
  summaryLine,
  unitProgress,
} from './formText';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic';
const MAX_PHOTOS = 30;
const DAYS_BACK = 7;

const utcDay = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + n));
  return t.toISOString().slice(0, 10);
};

/** "sot, 24 nëntor 2026" / "dje, 23 nën" / "e shtunë, 21 nën". */
const dayOptions = (today: string, phone: boolean, extra?: string) => {
  const days = Array.from({ length: DAYS_BACK }, (_, i) => {
    const iso = utcDay(today, -i);
    const word = i === 0 ? 'sot' : i === 1 ? 'dje' : null;
    const day = phone || i > 0 ? formatDay(iso) : formatDay(iso, true);
    return { value: iso, label: word ? `${word}, ${day}` : day };
  });
  // A correction keeps its work day, however long ago.
  if (extra && extra <= today && !days.some((d) => d.value === extra)) {
    days.push({ value: extra, label: formatDay(extra, true) });
  }
  return days;
};

const qtyOf = (text: string | number) => {
  const n = Number(String(text).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};

/** What a quantity row is: a grid of taps, a number with places, a number. */
type Row = {
  key: string; // step code, or '' for the phase
  nr: string;
  title: string;
  unitCode: string | null;
  doneQty: number;
  target: number | null;
  set: FormUnitSet | null;
  taps: boolean;
};

export interface ReportFormV2Props {
  scope: QueueScope;
  projectTitle: string;
  phases: ReporterPhaseCard[];
  /** The grids by phase; the reporter's cards carry their own. */
  units?: FormUnits;
  initialPhase: string | null;
  /** Told when the phase changes, for a title outside the form. */
  onPhase?: (code: string | null) => void;
  today: string;
  /** The crew of the reporter's last report, to start from. */
  initialCrew?: number | null;
  check: (input: SubmitReportInput) => Promise<CheckReportResult>;
  onDone: () => void;
  onCancel: () => void;
  /** A full page on the phone, a modal on the desktop. */
  layout?: 'page' | 'sheet';
  /** "Sot nuk u punua" on the reporter's home: open on the no-work day. */
  initialNoWork?: boolean;
  /** "Korrigjo raportin": the returned report this one replaces. */
  correcting?: ReportView | null;
}

// ---------- Pieces ----------

const SectionTitle = ({
  children,
  aside,
}: {
  children: React.ReactNode;
  aside?: React.ReactNode;
}) => (
  <div className='flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1'>
    <h2 className='text-[16px] font-extrabold text-default'>{children}</h2>
    {aside && <span className='text-xs text-secondary'>{aside}</span>}
  </div>
);

const ProgressBar = ({
  before,
  after,
  total,
}: {
  before: number;
  after: number;
  total: number;
}) => {
  const pct = (n: number) =>
    `${Math.min(100, (n / Math.max(total, 1)) * 100)}%`;
  return (
    <span
      aria-hidden
      className='relative block h-2 flex-1 overflow-hidden rounded-full bg-surface-muted'
    >
      <span
        className='absolute inset-y-0 left-0 bg-primary/40'
        style={{ width: pct(before) }}
      />
      <span
        className='absolute inset-y-0 bg-navy-fg'
        style={{ left: pct(before), width: pct(Math.max(0, after - before)) }}
      />
    </span>
  );
};

const UnitGrid = ({
  row,
  picked,
  onToggle,
  phone,
}: {
  row: Row;
  picked: string[];
  onToggle: (unit: string) => void;
  phone: boolean;
}) => {
  const set = row.set!;
  return (
    <div
      className={cx(
        'mt-3 grid gap-2',
        phone
          ? 'grid-cols-7'
          : 'grid-cols-[repeat(auto-fill,minmax(76px,1fr))]',
      )}
    >
      {set.labels.map((u) => {
        const done = set.accepted.includes(u);
        const on = picked.includes(u);
        const name = unitDisplay(set.kind, u);
        return (
          <button
            key={u}
            type='button'
            disabled={done}
            aria-pressed={done ? undefined : on}
            aria-label={done ? `${name}, e kryer` : name}
            onClick={() => onToggle(u)}
            className={cx(
              'flex h-10 items-center justify-center gap-1 rounded-[10px] text-[13px] font-bold tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
              done
                ? 'cursor-default bg-surface-muted font-semibold text-tertiary'
                : on
                  ? 'bg-navy-fg text-canvas'
                  : 'bg-surface text-default ring-1 ring-inset ring-line-strong hover:ring-navy-fg',
            )}
          >
            {done && !phone && <IconCheck size={13} aria-hidden />}
            {phone ? unitShort(set.kind, u) : name}
          </button>
        );
      })}
    </div>
  );
};

/** The place chips beside a number (segments of the trench, tables). */
const PlaceChips = ({
  row,
  picked,
  onToggle,
}: {
  row: Row;
  picked: string[];
  onToggle: (unit: string) => void;
}) => {
  const set = row.set!;
  return (
    <div className='mt-2.5'>
      <div className='mb-1.5 text-xs font-semibold text-secondary'>
        Ku u punua (opsionale)
      </div>
      <div className='flex flex-wrap gap-1.5'>
        {set.labels.map((u) => {
          const done = set.accepted.includes(u);
          const on = picked.includes(u);
          return (
            <button
              key={u}
              type='button'
              disabled={done}
              aria-pressed={done ? undefined : on}
              onClick={() => onToggle(u)}
              className={cx(
                'rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ring-1',
                done
                  ? 'bg-surface-muted text-tertiary ring-transparent'
                  : on
                    ? 'bg-navy-fg text-canvas ring-transparent'
                    : 'bg-surface text-default ring-line hover:ring-line-strong',
              )}
            >
              {unitDisplay(set.kind, u)}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const PhotoTile = ({
  photo,
  label,
  onRemove,
}: {
  photo: PreparedPhoto;
  label: string;
  onRemove: () => void;
}) => (
  <div className='relative'>
    <img
      src={photo.previewUrl}
      alt={label}
      className='aspect-[4/3] w-full rounded-[12px] object-cover'
    />
    <button
      type='button'
      aria-label={`Hiq ${label}`}
      onClick={onRemove}
      className='absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-navy text-on-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
    >
      <IconX size={16} aria-hidden />
    </button>
  </div>
);

// ---------- The form ----------

/**
 * "Raport nga terreni" v2 (SPEC §6.4, canvas pp. 5–6): the header (day,
 * phase, crew, "Sot nuk u punua?"), 1 the work as taps on the units —
 * accepted ones done and shut —, 2 the photos per sub-phase, 3 the note
 * with three problem levels, then what is being sent and the phone's own
 * check. It goes through the offline queue: kept on the phone without a
 * signal, sent once (the client UUID stops a second copy).
 */
const ReportFormV2 = ({
  scope,
  projectTitle,
  phases,
  units,
  initialPhase,
  onPhase,
  today,
  initialCrew = null,
  check,
  onDone,
  onCancel,
  layout = 'sheet',
  initialNoWork = false,
  correcting = null,
}: ReportFormV2Props) => {
  const phone = layout === 'page';
  const notify = useNotification();
  const online = useOnline();
  const [prefill] = useState(() =>
    correcting ? correctionPrefill(correcting) : null,
  );
  const startPhase = correcting?.phase.code ?? initialPhase;
  const [date, setDate] = useState<string | null>(
    correcting?.reportDate ?? today,
  );
  const [phaseCode, setPhaseCode] = useState<string | null>(
    startPhase && phases.some((p) => p.phase.code === startPhase)
      ? startPhase
      : (phases[0]?.phase.code ?? null),
  );
  const [crew, setCrew] = useState<number | null>(
    prefill ? (prefill.crew ?? initialCrew) : initialCrew,
  );
  const [noWork, setNoWork] = useState(prefill?.noWork ?? initialNoWork);
  const [noWorkReason, setNoWorkReason] = useState<NoWorkReasonCode | null>(
    prefill?.noWorkReason ?? null,
  );
  const [picks, setPicks] = useState<Record<string, string[]>>(
    prefill?.picks ?? {},
  );
  const [qty, setQty] = useState<Record<string, string | number>>(
    prefill?.qty ?? {},
  );
  const [checks, setChecks] = useState<Record<string, boolean>>(
    prefill?.checks ?? {},
  );
  const [photos, setPhotos] = useState<
    (PreparedPhoto & { stepCode: string | null })[]
  >([]);
  const [preparing, setPreparing] = useState(0);
  const [text, setText] = useState(prefill?.text ?? '');
  const [level, setLevel] = useState<ProblemLevelCode>(
    prefill?.level ?? 'none',
  );
  const [tried, setTried] = useState(false);
  const [warnings, setWarnings] = useState<Violation[]>([]);
  const [errors, setErrors] = useState<Violation[]>([]);
  const [pending, setPending] = useState<SubmitReportInput | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const previews = useRef(new Set<string>());
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (done) onDoneRef.current();
  }, [done]);
  useEffect(() => {
    const alive = previews.current;
    return () => alive.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const phase = phases.find((p) => p.phase.code === phaseCode) ?? null;
  useEffect(() => {
    onPhase?.(phaseCode);
  }, [onPhase, phaseCode]);
  const grids: Record<string, FormUnitSet> = useMemo(
    () => (phase ? (phase.units ?? units?.[phase.phase.code] ?? {}) : {}),
    [phase, units],
  );

  // The quantity rows of the phase, in order; the ✓ steps apart.
  const rows: Row[] = useMemo(() => {
    if (!phase) return [];
    const out: Row[] = [];
    const quantitySteps = phase.steps.filter((s) => s.kind === 'unit');
    if (phase.unit && !phase.isSequential && quantitySteps.length === 0) {
      out.push({
        key: '',
        nr: phase.phase.nr,
        title: phase.unit.label ?? phase.phase.shortTitle,
        unitCode: phase.unit.code,
        doneQty: phase.progress.doneQty,
        target: phase.progress.target,
        set: grids[''] ?? null,
        taps: countsTaps(grids[''] ?? null, phase.unit.code),
      });
    }
    for (const s of quantitySteps) {
      const set = grids[s.code] ?? null;
      out.push({
        key: s.code,
        nr: s.nr ?? s.code,
        title: s.title,
        unitCode: s.unit?.code ?? null,
        doneQty: s.doneQty,
        target: s.target,
        set,
        taps: countsTaps(set, s.unit?.code ?? null),
      });
    }
    return out;
  }, [phase, grids]);
  const checkSteps: StepView[] = useMemo(
    () => (phase ? phase.steps.filter((s) => s.kind === 'check') : []),
    [phase],
  );

  const qtyFor = (row: Row) =>
    row.taps
      ? (picks[row.key] ?? []).filter((u) => !row.set!.accepted.includes(u))
          .length
      : qtyOf(qty[row.key] ?? '');

  const lines: LineInput[] = useMemo(() => {
    if (noWork) return [];
    const out: LineInput[] = [];
    for (const row of rows) {
      const n = qtyFor(row);
      if (n <= 0) continue;
      const units = (picks[row.key] ?? []).filter(
        (u) => !row.set?.accepted.includes(u),
      );
      out.push({
        stepCode: row.key || null,
        qtyDelta: n,
        checkDone: false,
        unitLabels: units,
      });
    }
    for (const s of checkSteps) {
      if (!s.isDone && checks[s.code]) {
        out.push({ stepCode: s.code, qtyDelta: 0, checkDone: true });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noWork, rows, picks, qty, checks, checkSteps]);

  const workRows = rows.filter((r) => qtyFor(r) > 0);
  const photosByStep = photos.reduce<Record<string, number>>((acc, p) => {
    if (p.stepCode) acc[p.stepCode] = (acc[p.stepCode] ?? 0) + 1;
    return acc;
  }, {});
  const minPhotos = phase
    ? minPhotosFor(phase.phase.code, phase.templateCode)
    : 1;
  const reasonLabel =
    NO_WORK_REASONS.find((r) => r.value === noWorkReason)?.label ?? null;

  const issues = formIssues({
    noWork,
    noWorkReason,
    hasWork: lines.length > 0,
    // a photo per quantity sub-phase; a phase-level line counts as the phase
    stepsWithWork: workRows
      .filter((r) => r.key)
      .map((r) => ({ code: r.key, nr: r.nr })),
    photosByStep,
    photos: photos.length,
    minPhotos,
    level,
    problemText: text,
    date,
    today,
  });

  const parts: SummaryPart[] = workRows.map((r) => ({
    nr: r.nr,
    qty: qtyFor(r),
    unit: r.taps ? null : r.unitCode,
    title: r.title,
  }));
  const summary = summaryLine({
    parts,
    checks: checkSteps
      .filter((s) => checks[s.code] && !s.isDone)
      .map((s) => s.nr ?? s.code),
    photos: photos.length,
    crew,
    noWork: noWork ? (reasonLabel ?? 'pa arsye') : null,
  });

  // "Inverterë të lidhur plotësisht (AC + DC): 4 → 7 nga 13"
  const complete = phase
    ? completeLine(
        phase.phase.code,
        rows
          .filter((r) => r.taps && r.set)
          .map((r) => ({ set: r.set!, picked: picks[r.key] ?? [] })),
      )
    : null;

  // On the phone the navy page header carries the phase (canvas p. 6).
  const completeText =
    complete && !noWork
      ? `${complete.subject}: ${complete.before} → ${complete.after} nga ${complete.total}`
      : null;
  useReporterHead(
    phone
      ? {
          title: phase
            ? `${phase.phase.nr} ${phase.phase.shortTitle}`
            : 'Raport nga terreni',
          over: projectTitle,
          center: correcting
            ? `Korrigjo raportin nr. ${correcting.reportNo ?? ''}`
            : 'Raport nga terreni',
          under:
            complete && !noWork ? (
              <>
                {complete.subject}:{' '}
                <b className='text-on-navy'>
                  {complete.before} → {complete.after}
                </b>{' '}
                nga {complete.total}
              </>
            ) : null,
          back: { label: 'Kthehu', onClick: onCancel },
        }
      : null,
    [phone, phase?.phase.code, projectTitle, correcting?.id, completeText].join(
      '|',
    ),
  );

  const dirty =
    !done &&
    (lines.length > 0 || photos.length > 0 || text.trim() !== '' || noWork);
  const blocker = useBlocker(dirty && !sending);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const reset = () => {
    setPicks({});
    setQty({});
    setChecks({});
    setWarnings([]);
    setErrors([]);
    setPending(null);
  };

  const toggleUnit = (key: string, unit: string) =>
    setPicks((prev) => {
      const list = prev[key] ?? [];
      return {
        ...prev,
        [key]: list.includes(unit)
          ? list.filter((u) => u !== unit)
          : [...list, unit],
      };
    });

  const addPhotos = async (files: File[], stepCode: string | null) => {
    const room = Math.max(0, MAX_PHOTOS - photos.length - preparing);
    const picked = files
      .filter((f) => f.size <= PHOTO_MAX_BYTES)
      .slice(0, room);
    if (picked.length === 0) return;
    setPreparing((n) => n + picked.length);
    try {
      const prepared = await Promise.all(picked.map(preparePhoto));
      prepared.forEach((p) => previews.current.add(p.previewUrl));
      setPhotos((prev) => [
        ...prev,
        ...prepared.map((p) => ({ ...p, stepCode })),
      ]);
    } finally {
      setPreparing((n) => n - picked.length);
    }
  };
  const removePhoto = (id: string) =>
    setPhotos((prev) => {
      const gone = prev.find((p) => p.clientPhotoId === id);
      if (gone) {
        URL.revokeObjectURL(gone.previewUrl);
        previews.current.delete(gone.previewUrl);
      }
      return prev.filter((p) => p.clientPhotoId !== id);
    });

  const build = (): SubmitReportInput | null => {
    if (!phase || !date) return null;
    const problem = !noWork && level !== 'none';
    return {
      id: newReportId(),
      clientId: nextClientId(),
      phaseCode: phase.phase.code,
      reportDate: date,
      note: problem ? null : text.trim() || null,
      hasProblem: problem,
      problemLevel: noWork ? 'none' : level,
      problemText: problem ? text.trim() || null : null,
      crewCount: crew,
      isNoWork: noWork,
      noWorkReason: noWork ? noWorkReason : null,
      supersedesReportId: correcting?.id ?? null,
      device: DEVICE_INFO(),
      lines,
      photos: noWork
        ? []
        : photos.map((p) => ({
            clientPhotoId: p.clientPhotoId,
            takenAt: p.takenAt,
            stepCode: p.stepCode,
          })),
    };
  };

  const send = async (input: SubmitReportInput) => {
    if (!phase) return;
    setSending(true);
    try {
      const result = await enqueueReport({
        scope,
        input,
        photos: noWork ? [] : photos,
        phaseLabel: noWork
          ? 'Ditë pa punë'
          : `${phase.phase.nr} ${phase.phase.shortTitle}`,
        projectTitle,
      });
      setDone(true);
      if (result.sent) notify.success(QUEUE_TEXT.sent);
      else if (result.error && navigator.onLine) {
        notify.error(result.error, QUEUE_TEXT.needsFix);
      } else notify.success(QUEUE_TEXT.savedOffline, QUEUE_TEXT.pending);
    } finally {
      setSending(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (issues.length) return;
    const input = build();
    if (!input) return;
    setErrors([]);
    setWarnings([]);
    if (navigator.onLine) {
      setSending(true);
      try {
        const result = await check(input);
        if (!result.ok) {
          setErrors(result.errors);
          return;
        }
        if (result.warnings.length) {
          setWarnings(result.warnings);
          setPending(input);
          return;
        }
      } catch {
        // No answer: the queue keeps it and finds out.
      } finally {
        setSending(false);
      }
    }
    await send(input);
  };

  const issueAt = (at: string) =>
    tried ? issues.filter((i) => i.at === at) : [];
  const levelInfo = PROBLEM_LEVELS.find((l) => l.value === level)!;

  // ---------- header ----------
  const header = (
    <div className='flex flex-col gap-3'>
      {!online && (
        <Banner tone='warn'>
          Pa internet. Raporti ruhet në telefon dhe dërgohet vetë sapo të ketë
          rrjet.
        </Banner>
      )}
      {correcting && (
        <Banner tone='info'>
          <b>Korrigjon raportin nr. {correcting.reportNo ?? ''}.</b>{' '}
          {correcting.reviewNote && (
            <>
              Shënimi i inxhinierit: {correcting.reviewNote}
              {correcting.reviewedBy
                ? ` — ${firstName(correcting.reviewedBy.fullName)}`
                : ''}
              .{' '}
            </>
          )}
          Puna e raportit të kthyer është plotësuar; ndrysho çfarë duhet dhe
          shto fotot përsëri.
        </Banner>
      )}
      <div className={cx('grid gap-3', phone ? 'grid-cols-2' : 'grid-cols-3')}>
        <Select
          label='Dita e punës'
          value={date}
          onChange={setDate}
          allowDeselect={false}
          data={dayOptions(today, phone, correcting?.reportDate)}
          error={issueAt('date')[0]?.message}
        />
        <Select
          label='Faza'
          value={phaseCode}
          onChange={(v) => {
            setPhaseCode(v);
            reset();
          }}
          allowDeselect={false}
          data={phases.map((p) => ({
            value: p.phase.code,
            label: `${p.phase.nr} ${p.phase.shortTitle}`,
          }))}
          // The ACE engineer who holds the phase (Fazat dhe përgjegjësit).
          description={
            phase?.engineer ? `Inxhinieri: ${phase.engineer}` : undefined
          }
          className={phone ? 'order-3 col-span-2' : undefined}
        />
        <div>
          <div className='mb-1 text-sm font-medium text-default'>
            Punëtorë sot
          </div>
          <div className='flex h-9 items-center justify-between rounded-[10px] bg-surface px-1 ring-1 ring-inset ring-line-strong'>
            <ActionIcon
              variant='subtle'
              color='neutral'
              aria-label='Një punëtor më pak'
              disabled={!crew}
              onClick={() => setCrew((c) => Math.max(0, (c ?? 0) - 1))}
            >
              <IconMinus size={16} aria-hidden />
            </ActionIcon>
            <b
              className='tabular-nums text-default'
              aria-live='polite'
              aria-label={`Punëtorë sot: ${crew ?? 'pa shënuar'}`}
            >
              {crew ?? '—'}
            </b>
            <ActionIcon
              variant='subtle'
              color='neutral'
              aria-label='Një punëtor më shumë'
              disabled={(crew ?? 0) >= 200}
              onClick={() => setCrew((c) => (c ?? 0) + 1)}
            >
              <IconPlus size={16} aria-hidden />
            </ActionIcon>
          </div>
        </div>
      </div>
      <div className='flex flex-wrap items-center justify-between gap-2 text-xs'>
        {complete && !noWork && !phone ? (
          <span className='text-secondary'>
            {complete.subject}:{' '}
            <b className='text-default'>
              {complete.before} → {complete.after}
            </b>{' '}
            nga {complete.total}
          </span>
        ) : (
          <span />
        )}
        <button
          type='button'
          onClick={() => {
            setNoWork((v) => !v);
            setTried(false);
          }}
          className='text-[13px] font-bold text-navy-fg hover:underline'
        >
          {noWork ? '← Kthehu te raporti i punës' : NO_WORK_LINK}
        </button>
      </div>
    </div>
  );

  // ---------- 1 · the work ----------
  const work = (
    <section aria-label='Çka u punua sot' className='flex flex-col gap-3'>
      <SectionTitle
        aside={
          rows.some((r) => r.taps)
            ? `Prek ${rows.find((r) => r.taps)?.set?.noun ?? 'njësitë'} e kryera sot. Sasia numërohet vetë.`
            : undefined
        }
      >
        {FORM_SECTIONS.work}
      </SectionTitle>
      {rows.map((row) => {
        const picked = picks[row.key] ?? [];
        const p = row.set ? unitProgress(row.set, picked, row.doneQty) : null;
        const n = qtyFor(row);
        const title = (
          <span className='min-w-0'>
            <b className='block text-[14.5px] text-default'>
              <span className='text-primary-fg'>{row.nr}</span> {row.title}
            </b>
            <span className='block text-xs text-secondary'>
              deri tani {formatQty(row.taps && p ? p.before : row.doneQty)}
              {row.target !== null &&
                ` nga ${formatQty(row.taps && p ? p.total : row.target)}`}{' '}
              {row.taps ? (phone ? '' : row.set!.noun) : row.unitCode}
              {row.taps && phone && row.set!.accepted.length > 0
                ? ' · gri janë të kryer'
                : ''}
            </span>
          </span>
        );
        const issue = issueAt(row.key)[0];
        return (
          <div
            key={row.key || 'phase'}
            className={cx(
              'rounded-[16px] bg-surface px-4 py-3.5 ring-1 ring-line',
              issue && 'ring-warning-solid',
            )}
          >
            <div className='flex items-start justify-between gap-3'>
              {title}
              {row.taps ? (
                <span className='shrink-0 text-right'>
                  <b className='block text-2xl leading-none tabular-nums text-default'>
                    +{n}
                  </b>
                  <span className='text-xs text-secondary'>sot</span>
                </span>
              ) : (
                <NumberInput
                  aria-label={`${row.nr} ${row.title} sot`}
                  placeholder={`+ ${row.unitCode ?? ''} sot`}
                  value={qty[row.key] ?? ''}
                  onChange={(v) => setQty({ ...qty, [row.key]: v })}
                  min={0}
                  decimalScale={2}
                  decimalSeparator=','
                  hideControls
                  inputMode='decimal'
                  className='w-28 shrink-0'
                  classNames={{ input: 'text-right tabular-nums' }}
                />
              )}
            </div>
            {row.taps && (
              <UnitGrid
                row={row}
                picked={picked}
                onToggle={(u) => toggleUnit(row.key, u)}
                phone={phone}
              />
            )}
            {!row.taps && row.set && (
              <PlaceChips
                row={row}
                picked={picked}
                onToggle={(u) => toggleUnit(row.key, u)}
              />
            )}
            {row.taps && p && (
              <div className='mt-3 flex items-center gap-3'>
                <ProgressBar
                  before={p.before}
                  after={p.after}
                  total={p.total}
                />
                <span className='shrink-0 text-xs text-secondary'>
                  {phone ? 'bëhen' : 'pas këtij raporti'}{' '}
                  <b className='tabular-nums text-default'>{p.after}</b> nga{' '}
                  {p.total}
                </span>
              </div>
            )}
          </div>
        );
      })}
      {checkSteps.map((s) => (
        <label
          key={s.code}
          className='flex cursor-pointer items-center justify-between gap-3 rounded-[16px] bg-surface px-4 py-3 ring-1 ring-line'
        >
          <span className='flex items-center gap-3'>
            <Checkbox
              size='md'
              checked={s.isDone || Boolean(checks[s.code])}
              disabled={s.isDone}
              onChange={(e) =>
                setChecks({ ...checks, [s.code]: e.currentTarget.checked })
              }
              aria-label={`${s.nr} ${s.title}`}
            />
            <b className='text-[14.5px] text-default'>
              <span className='text-primary-fg'>{s.nr}</span> {s.title}
            </b>
          </span>
          <span className='shrink-0 text-xs text-secondary'>
            {s.isDone ? 'e kryer' : 'shëno kur kryhet'}
          </span>
        </label>
      ))}
      {issueAt('work').map((i) => (
        <p key={i.message} role='alert' className='text-sm text-danger-fg'>
          {i.message}
        </p>
      ))}
    </section>
  );

  // ---------- 2 · photos ----------
  // "8.10.1 lidhjet AC" (canvas p. 6); the full title stays for screen readers.
  const shortName = (r: Row) => {
    const tag = stepTag(r.title);
    const word = r.title.split(' ')[0]?.toLowerCase();
    return tag && word ? `${r.nr} ${word} ${tag}` : `${r.nr} ${r.title}`;
  };
  const stepRows = workRows.filter((r) => r.key);
  const otherPhotos = photos.some((p) => p.stepCode === null);
  const photoGroups: { key: string | null; title: string; full: string }[] = [
    ...stepRows.map((r) => ({
      key: r.key,
      title: shortName(r),
      full: `${r.nr} ${r.title}`,
    })),
    // The day's photos without a sub-phase: only when there is none with
    // work, a problem to show, or such photos already taken.
    ...(stepRows.length === 0 || level !== 'none' || otherPhotos
      ? [
          {
            key: null,
            title: stepRows.length
              ? 'Të tjera (problemi, vendi)'
              : 'Fotot e ditës',
            full: stepRows.length
              ? 'Të tjera (problemi, vendi)'
              : 'Fotot e ditës',
          },
        ]
      : []),
  ];
  let counter = 0;
  const photoSection = (
    <section aria-label='Fotot' className='flex flex-col gap-3'>
      <SectionTitle
        aside={
          phone
            ? undefined
            : 'Të paktën 1 foto për çdo nënfazë me sasi, e bërë në vendin e punës.'
        }
      >
        {FORM_SECTIONS.photos}
      </SectionTitle>
      <div
        className={cx(
          'grid gap-4',
          phone
            ? 'rounded-[16px] bg-surface p-3.5 shadow-sm'
            : 'sm:grid-cols-2',
        )}
      >
        {photoGroups.map((g) => {
          const mine = photos.filter((p) => p.stepCode === g.key);
          const issue = g.key ? issueAt(g.key)[0] : null;
          return (
            <div key={g.key ?? 'other'}>
              <div
                className={cx(
                  'mb-1.5 truncate text-[13px] font-bold',
                  issue ? 'text-danger-fg' : 'text-default',
                )}
              >
                {g.title} · {mine.length} foto
              </div>
              <div className='grid grid-cols-3 gap-2'>
                {mine.map((p) => {
                  counter += 1;
                  const label = `foto ${counter}`;
                  return (
                    <PhotoTile
                      key={p.clientPhotoId}
                      photo={p}
                      label={label}
                      onRemove={() => removePhoto(p.clientPhotoId)}
                    />
                  );
                })}
                <FileButton
                  onChange={(files) => void addPhotos(files, g.key)}
                  accept={ACCEPT}
                  multiple
                  // A phone opens the camera at once; a computer its files.
                  inputProps={{ capture: 'environment' } as never}
                >
                  {(props) => (
                    <button
                      {...props}
                      type='button'
                      aria-label={`Shto foto për ${g.full}`}
                      disabled={photos.length + preparing >= MAX_PHOTOS}
                      className='grid aspect-[4/3] place-items-center rounded-[12px] border border-dashed border-line-strong bg-surface text-navy-fg hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50'
                    >
                      <span className='flex flex-col items-center gap-1 text-xs font-bold'>
                        <IconCamera size={18} aria-hidden />
                        {preparing ? 'Duke përgatitur…' : 'Shto foto'}
                      </span>
                    </button>
                  )}
                </FileButton>
              </div>
              {issue && (
                <p role='alert' className='mt-1 text-xs text-danger-fg'>
                  {issue.message}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {phone && (
        <p className='text-xs text-secondary'>
          Të paktën 1 foto për çdo nënfazë me sasi. Hapet kamera; fotoja merr
          vetë orën.
        </p>
      )}
      {issueAt('photos').map((i) => (
        <p key={i.message} role='alert' className='text-sm text-danger-fg'>
          {i.message}
        </p>
      ))}
    </section>
  );

  // ---------- 3 · note and problem ----------
  const noteSection = (
    <section aria-label='Shënim dhe probleme' className='flex flex-col gap-3'>
      <SectionTitle>{FORM_SECTIONS.note}</SectionTitle>
      <Textarea
        aria-label='Shënim'
        placeholder={
          level === 'none'
            ? 'Shënim për inxhinierin (opsional)'
            : 'Çfarë ndodhi, ku, çfarë duhet'
        }
        autosize
        minRows={2}
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
      />
      <div
        role='radiogroup'
        aria-label='Problemi'
        className='grid grid-cols-3 gap-1 rounded-[14px] bg-surface-muted p-1'
      >
        {PROBLEM_LEVELS.map((l) => {
          const on = level === l.value;
          return (
            <button
              key={l.value}
              type='button'
              role='radio'
              aria-checked={on}
              onClick={() => setLevel(l.value)}
              className={cx(
                'rounded-[11px] px-2 py-2.5 text-[13px] font-bold transition-colors',
                on
                  ? l.value === 'blocking'
                    ? 'bg-danger-soft text-danger-fg'
                    : l.value === 'note'
                      ? 'bg-warning-soft text-warning-fg'
                      : 'bg-surface text-default shadow-card'
                  : 'text-secondary hover:text-default',
              )}
            >
              {l.label}
            </button>
          );
        })}
      </div>
      <Banner
        tone={level === 'blocking' ? 'bad' : level === 'note' ? 'warn' : 'info'}
      >
        <b>{levelInfo.lead}</b> {levelInfo.rest}
      </Banner>
      {issueAt('problem').map((i) => (
        <p key={i.message} role='alert' className='text-sm text-danger-fg'>
          {i.message}
        </p>
      ))}
    </section>
  );

  // ---------- a day without work ----------
  const noWorkSection = (
    <section aria-label='Ditë pa punë' className='flex flex-col gap-3'>
      <SectionTitle>Pse nuk u punua sot?</SectionTitle>
      <div
        role='radiogroup'
        aria-label='Arsyeja'
        className='flex flex-wrap gap-2'
      >
        {NO_WORK_REASONS.map((r) => {
          const on = noWorkReason === r.value;
          return (
            <button
              key={r.value}
              type='button'
              role='radio'
              aria-checked={on}
              onClick={() => setNoWorkReason(r.value)}
              className={cx(
                'rounded-full px-3.5 py-2 text-[13px] font-bold ring-1',
                on
                  ? 'bg-navy-fg text-canvas ring-transparent'
                  : 'bg-surface text-default ring-line-strong hover:ring-navy-fg',
              )}
            >
              {r.label}
            </button>
          );
        })}
      </div>
      {issueAt('noWork').map((i) => (
        <p key={i.message} role='alert' className='text-sm text-danger-fg'>
          {i.message}
        </p>
      ))}
      <Textarea
        aria-label='Shënim'
        placeholder='Shënim për inxhinierin (opsional)'
        autosize
        minRows={2}
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
      />
      <p className='text-xs text-secondary'>
        Dita pa punë dërgohet pa sasi dhe pa foto. Inxhinieri e sheh në shqyrtim
        dhe në arkiv.
      </p>
    </section>
  );

  const shownIssue = tried ? issues[0] : null;
  const footer = (
    <div
      className={cx(
        'flex gap-3 border-t border-line bg-surface-muted/60',
        phone
          ? 'sticky bottom-0 -mx-4 flex-col px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3'
          : '-mx-6 -mb-4 mt-2 items-center justify-between px-6 py-4',
      )}
    >
      <div className='min-w-0'>
        <div className='text-[11px] font-bold uppercase tracking-wide text-secondary'>
          Po dërgon
        </div>
        <b className='block text-[14.5px] tabular-nums text-default'>
          {summary}
        </b>
        {shownIssue ? (
          <span
            role='alert'
            className='block text-xs font-semibold text-danger-fg'
          >
            {shownIssue.message}
            {issues.length > 1 ? ` (+${issues.length - 1} të tjera)` : ''}
          </span>
        ) : issues.length === 0 && !errors.length && !warnings.length ? (
          <span className='block text-xs font-semibold text-success-fg'>
            {noWork ? 'Gati për t’u dërguar.' : READY_LINE}
          </span>
        ) : null}
      </div>
      <div className={cx('flex gap-2', phone && 'w-full')}>
        {!phone && (
          <Button variant='default' radius='xl' onClick={onCancel}>
            Anulo
          </Button>
        )}
        {pending ? (
          <Button
            type='button'
            radius='xl'
            size={phone ? 'lg' : 'md'}
            color='warning'
            loading={sending}
            leftSection={<IconCheck size={16} aria-hidden />}
            onClick={() => void send(pending)}
            className={phone ? 'flex-1' : undefined}
          >
            Dërgo gjithsesi
          </Button>
        ) : (
          <Button
            type='submit'
            radius='xl'
            size={phone ? 'lg' : 'md'}
            loading={sending}
            disabled={preparing > 0}
            leftSection={<IconCheck size={16} aria-hidden />}
            className={phone ? 'flex-1' : undefined}
          >
            {noWork ? 'Dërgo ditën pa punë' : 'Dërgo raportin'}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <form
      onSubmit={(e) => void submit(e)}
      noValidate
      className='flex flex-col gap-6'
      aria-label='Raport nga terreni'
    >
      {header}
      {noWork ? (
        noWorkSection
      ) : (
        <>
          {work}
          {photoSection}
          {noteSection}
        </>
      )}
      {errors.length > 0 && (
        <Banner tone='bad' role='alert'>
          <b>Raporti nuk mund të dërgohet:</b>
          <ul className='mt-1 list-disc pl-4'>
            {errors.map((v) => (
              <li key={`${v.code}-${v.stepCode ?? ''}`}>{v.message}</li>
            ))}
          </ul>
        </Banner>
      )}
      {warnings.length > 0 && (
        <Banner tone='warn' role='alert'>
          <b>Kontrolli para dërgimit:</b>
          <ul className='mt-1 list-disc pl-4'>
            {warnings.map((v) => (
              <li key={`${v.code}-${v.stepCode ?? ''}`}>{v.message}</li>
            ))}
          </ul>
          <div className='mt-1 text-xs'>
            Raporti dërgohet gjithsesi; inxhinieri vendos në shqyrtim.
          </div>
        </Banner>
      )}
      {footer}
      <ConfirmModal
        opened={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
        title='Raporti nuk është dërguar'
        message='Nëse largohesh, sasitë dhe fotot e shënuara humbasin.'
        submitLabel='Largohu'
        cancelLabel='Qëndro'
        tone='warning'
      />
    </form>
  );
};

export default ReportFormV2;
