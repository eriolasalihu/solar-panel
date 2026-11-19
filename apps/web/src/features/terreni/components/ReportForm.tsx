import {
  Button,
  Checkbox,
  FileButton,
  Select,
  Switch,
  Textarea,
  TextInput,
} from '@mantine/core';
import { IconCamera, IconCheck, IconX } from '@tabler/icons-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useBlocker } from 'react-router-dom';
import { ConfirmModal, cx, DayInput } from '@/components/common';
import useNotification from '@/hooks/useNotification';
import { formatQty } from '@/features/terreni/format';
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
  fieldName,
  isFieldCountStep,
  type LineInput,
  minPhotosFor,
  type ReporterPhaseCard,
  ROOF_STEPS,
  roofPlaceKind,
  stringShort,
  type SubmitReportInput,
  type Violation,
} from '@/features/terreni/shared';
import { Banner, Eyebrow } from '@/features/terreni/components';

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

/** A chip of the place picker (a field, a string). */
const PlaceChip = ({
  active,
  onClick,
  title,
  children,
}: {
  active: boolean;
  onClick: () => void;
  title?: string;
  children: React.ReactNode;
}) => (
  <button
    type='button'
    aria-pressed={active}
    title={title}
    onClick={onClick}
    className={cx(
      'rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ring-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
      active
        ? 'bg-navy-fg text-canvas ring-transparent'
        : 'bg-surface text-default ring-line hover:ring-line-strong',
    )}
  >
    {children}
  </button>
);

/** What the form needs of a phase (the reporter's cards carry exactly this). */
export type ReportablePhase = ReporterPhaseCard;

export interface ReportFormProps {
  scope: QueueScope;
  projectTitle: string;
  phases: ReportablePhase[];
  initialPhase: string | null;
  today: string;
  /** "Fatos · nënkontraktori": the reporter is always the caller (api.md §6). */
  reporterLabel: string;
  /** The server's pre-check, before sending (warnings shown first). */
  check: (input: SubmitReportInput) => Promise<CheckReportResult>;
  onDone: () => void;
  onCancel: () => void;
  /** A full page (the reporter) or a sheet (the office). */
  layout?: 'page' | 'sheet';
}

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic';
const MAX_PHOTOS = 12;

/** The gaps between reads for the "deri tani" line and the inputs. */
const qtyOf = (text: string) => {
  const n = Number(text.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};

/**
 * The daily report, shared by the office (a sheet) and the reporter's
 * phone (a page): date, who, the phase, today's quantities per sub-step
 * ("deri tani x / y"), the ✓ steps, a table or segment, the photos, a
 * note, "Ka problem". The server's warnings show before sending; the
 * report then goes through the offline queue (sent at once with a
 * connection, kept on the phone without one).
 */
const ReportForm = ({
  scope,
  projectTitle,
  phases,
  initialPhase,
  today,
  reporterLabel,
  check,
  onDone,
  onCancel,
  layout = 'sheet',
}: ReportFormProps) => {
  const notify = useNotification();
  const [date, setDate] = useState<string | null>(today);
  const [phaseCode, setPhaseCode] = useState<string | null>(
    initialPhase && phases.some((p) => p.phase.code === initialPhase)
      ? initialPhase
      : (phases[0]?.phase.code ?? null),
  );
  const [qty, setQty] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [place, setPlace] = useState<string | null>(null);
  // Roof: the strings named, and those whose Voc was measured (7.4).
  const [strings, setStrings] = useState<string[]>([]);
  const [voc, setVoc] = useState<string[]>([]);
  const [photos, setPhotos] = useState<PreparedPhoto[]>([]);
  const [preparing, setPreparing] = useState(0);
  const [note, setNote] = useState('');
  const [hasProblem, setHasProblem] = useState(false);
  const [problemText, setProblemText] = useState('');
  const [warnings, setWarnings] = useState<Violation[]>([]);
  const [errors, setErrors] = useState<Violation[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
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
  const steps = useMemo(() => phase?.steps ?? [], [phase]);
  // A roof project: fields and strings instead of tables and segments.
  const roof = phase?.roof ?? null;
  const phaseLevel = Boolean(
    phase &&
    phase.unit &&
    !phase.isSequential &&
    // Roof 7.2 / 7.3 take their quantity on a sub-phase, not on the phase.
    !(
      roof &&
      steps.some(
        (s) =>
          s.kind === 'unit' && s.unit?.quantityKey === phase.unit?.quantityKey,
      )
    ),
  );
  const minPhotos = phase
    ? minPhotosFor(phase.phase.code, phase.templateCode)
    : 1;
  const isTables =
    phase && !roof ? ['F3', 'F4'].includes(phase.phase.code) : false;
  const isSegments =
    phase && !roof ? ['F6', 'F7'].includes(phase.phase.code) : false;
  const roofCode = roof && phase ? phase.phase.code : null;
  const hasFieldPlace =
    roofCode !== null &&
    (phaseLevel
      ? roofPlaceKind(roofCode, null) !== 'none'
      : steps.some((s) => roofPlaceKind(roofCode, s.code) !== 'none'));
  const hasStringPlace =
    roofCode !== null &&
    ((phaseLevel && roofPlaceKind(roofCode, null) === 'strings') ||
      steps.some((s) => roofPlaceKind(roofCode, s.code) === 'strings'));
  const fieldStrings = useMemo(
    () =>
      roof && place ? roof.strings.filter((s) => s.fieldLabel === place) : [],
    [roof, place],
  );
  const isPanels = roofCode === ROOF_STEPS.panelsPhase;
  const segmentOptions = useMemo(
    () =>
      phase
        ? Array.from({ length: phase.segmentCount }, (_, i) => ({
            value: String(i),
            label: `${i * 50}–${(i + 1) * 50} m`,
          }))
        : [],
    [phase],
  );

  const lines = useMemo((): LineInput[] => {
    const out: LineInput[] = [];
    if (phaseLevel && qtyOf(qty.__phase ?? '') > 0) {
      out.push({
        stepCode: null,
        qtyDelta: qtyOf(qty.__phase ?? ''),
        checkDone: false,
      });
    }
    for (const step of steps) {
      if (step.kind === 'unit') {
        const n = qtyOf(qty[step.code] ?? '');
        if (n > 0)
          out.push({ stepCode: step.code, qtyDelta: n, checkDone: false });
      } else if (!step.isDone && checks[step.code]) {
        out.push({ stepCode: step.code, qtyDelta: 0, checkDone: true });
      }
    }
    // Roof: a sub-phase counted in fields is ticked for the chosen field.
    if (roofCode && place) {
      for (const step of steps) {
        if (
          step.kind === 'unit' &&
          isFieldCountStep(step.code) &&
          checks[step.code] &&
          !out.some((l) => l.stepCode === step.code)
        ) {
          out.push({ stepCode: step.code, qtyDelta: 1, checkDone: false });
        }
      }
    }
    return out.map((line) => {
      const kind = roofCode ? roofPlaceKind(roofCode, line.stepCode) : 'none';
      return {
        ...line,
        ...(isTables && place ? { tableLabel: place } : {}),
        ...(isSegments && place ? { segmentIndex: Number(place) } : {}),
        ...(kind !== 'none' && place ? { fieldLabel: place } : {}),
        ...(kind === 'strings' && place && strings.length
          ? { stringLabels: strings }
          : {}),
        ...(isPanels && line.stepCode === null && voc.length
          ? { vocLabels: voc }
          : {}),
      };
    });
  }, [
    phaseLevel,
    qty,
    steps,
    checks,
    isTables,
    isSegments,
    place,
    roofCode,
    strings,
    voc,
    isPanels,
  ]);

  const dirty =
    !done &&
    (lines.length > 0 || photos.length > 0 || note.trim() !== '' || hasProblem);
  const blocker = useBlocker(dirty && !sending);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const addPhotos = async (files: File[]) => {
    const room = Math.max(0, MAX_PHOTOS - photos.length - preparing);
    const picked = files
      .filter((f) => f.size <= PHOTO_MAX_BYTES)
      .slice(0, room);
    if (picked.length === 0) return;
    setPreparing((n) => n + picked.length);
    try {
      const prepared = await Promise.all(picked.map(preparePhoto));
      prepared.forEach((p) => previews.current.add(p.previewUrl));
      setPhotos((prev) => [...prev, ...prepared]);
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
    return {
      id: newReportId(),
      clientId: nextClientId(),
      phaseCode: phase.phase.code,
      reportDate: date,
      note: note.trim() || null,
      hasProblem,
      problemText: hasProblem ? problemText.trim() || null : null,
      supersedesReportId: null,
      device: DEVICE_INFO(),
      lines,
      photos: photos.map((p) => ({
        clientPhotoId: p.clientPhotoId,
        takenAt: p.takenAt,
      })),
    };
  };

  const validate = () => {
    if (!phase) return 'Zgjidhni fazën.';
    if (!date) return 'Shkruani datën e raportit.';
    if (date > today) return 'Data e raportit nuk mund të jetë në të ardhmen.';
    if (lines.length === 0)
      return 'Shënoni të paktën një sasi ose një ✓ për sot.';
    if (photos.length < minPhotos) {
      return minPhotos === 1
        ? 'Shtoni të paktën një foto nga terreni.'
        : `Shtoni të paktën ${minPhotos} foto (fazat e kanalit).`;
    }
    if (hasProblem && !problemText.trim())
      return 'Shkruani cili është problemi.';
    return null;
  };

  const [pending, setPending] = useState<SubmitReportInput | null>(null);

  const send = async (input: SubmitReportInput) => {
    if (!phase) return;
    setSending(true);
    try {
      const result = await enqueueReport({
        scope,
        input,
        photos,
        phaseLabel: `${phase.phase.nr} ${phase.phase.shortTitle}`,
        projectTitle,
      });
      setDone(true);
      if (result.sent) notify.success(QUEUE_TEXT.sent);
      else if (result.error && navigator.onLine)
        notify.error(result.error, QUEUE_TEXT.needsFix);
      else notify.success(QUEUE_TEXT.savedOffline, QUEUE_TEXT.pending);
    } finally {
      setSending(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = validate();
    setFormError(problem);
    if (problem) return;
    const input = build();
    if (!input) return;
    setErrors([]);
    setWarnings([]);
    // Online: ask the server first, so cap / order warnings show before sending.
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
        // The check itself failed (no answer): the queue will find out.
      } finally {
        setSending(false);
      }
    }
    await send(input);
  };

  const field = (
    <div
      className={cx('flex flex-col gap-3.5', layout === 'page' && 'text-base')}
    >
      <div className='grid gap-3 sm:grid-cols-2'>
        <DayInput
          label='Data'
          value={date}
          onChange={setDate}
          maxDate={new Date()}
        />
        <TextInput label='Raportuesi' value={reporterLabel} readOnly />
      </div>
      <Select
        label='Faza'
        value={phaseCode}
        onChange={(v) => {
          setPhaseCode(v);
          setQty({});
          setChecks({});
          setPlace(null);
          setStrings([]);
          setVoc([]);
          setWarnings([]);
          setErrors([]);
        }}
        allowDeselect={false}
        data={phases.map((p) => ({
          value: p.phase.code,
          label: `${p.phase.nr} ${p.phase.shortTitle}`,
        }))}
        nothingFoundMessage='Asnjë fazë e hapur'
      />

      <div>
        <Eyebrow className='mb-1.5'>Sasitë e sotme</Eyebrow>
        {phase && (phaseLevel || steps.length > 0) ? (
          <div className='flex flex-col'>
            {phaseLevel && phase.unit && (
              <div className='grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2.5 py-2'>
                <div>
                  <b className='text-[13px] text-default'>
                    {phase.unit.label ?? phase.unit.code}
                  </b>
                  <span className='block text-xs text-secondary'>
                    deri tani {formatQty(phase.progress.doneQty)} /{' '}
                    {formatQty(phase.progress.target ?? 0)} {phase.unit.code}
                  </span>
                </div>
                <TextInput
                  size='sm'
                  inputMode='decimal'
                  aria-label={`${phase.unit.label ?? phase.unit.code} sot`}
                  placeholder={`+ ${phase.unit.code} sot`}
                  value={qty.__phase ?? ''}
                  onChange={(e) =>
                    setQty({ ...qty, __phase: e.currentTarget.value })
                  }
                  classNames={{ input: 'text-right tabular-nums' }}
                />
              </div>
            )}
            {steps.map((step) =>
              roof &&
              place &&
              step.kind === 'unit' &&
              isFieldCountStep(step.code) ? (
                <Checkbox
                  key={step.code}
                  className='border-t border-line py-2.5'
                  size='md'
                  label={
                    <span className='text-[13px]'>
                      <b>{step.nr}</b> {step.title} · {fieldName(place)}
                      <span className='block text-xs text-secondary'>
                        deri tani {formatQty(step.doneQty)} /{' '}
                        {formatQty(step.target ?? 0)} {step.unit?.code}
                      </span>
                    </span>
                  }
                  checked={Boolean(checks[step.code])}
                  onChange={(e) =>
                    setChecks({
                      ...checks,
                      [step.code]: e.currentTarget.checked,
                    })
                  }
                />
              ) : step.kind === 'unit' ? (
                <div
                  key={step.code}
                  className='grid grid-cols-[minmax(0,1fr)_120px] items-center gap-2.5 border-t border-line py-2'
                >
                  <div>
                    <b className='text-[13px] text-default'>
                      {step.nr} {step.title}
                    </b>
                    <span className='block text-xs text-secondary'>
                      deri tani {formatQty(step.doneQty)} /{' '}
                      {formatQty(step.target ?? 0)} {step.unit?.code}
                    </span>
                  </div>
                  <TextInput
                    size='sm'
                    inputMode='decimal'
                    aria-label={`${step.nr} ${step.title} sot`}
                    placeholder={`+ ${step.unit?.code} sot`}
                    value={qty[step.code] ?? ''}
                    onChange={(e) =>
                      setQty({ ...qty, [step.code]: e.currentTarget.value })
                    }
                    classNames={{ input: 'text-right tabular-nums' }}
                  />
                </div>
              ) : (
                <Checkbox
                  key={step.code}
                  className='border-t border-line py-2.5'
                  size='md'
                  label={
                    <span className='text-[13px]'>
                      <b>{step.nr}</b> {step.title}{' '}
                      {step.isDone && (
                        <span className='text-tertiary'>(e kryer)</span>
                      )}
                    </span>
                  }
                  checked={step.isDone || Boolean(checks[step.code])}
                  disabled={step.isDone}
                  onChange={(e) =>
                    setChecks({
                      ...checks,
                      [step.code]: e.currentTarget.checked,
                    })
                  }
                />
              ),
            )}
          </div>
        ) : (
          <div className='text-sm text-secondary'>
            Kjo fazë shënohet si tërësi.
          </div>
        )}
      </div>

      {phase && roof && hasFieldPlace && (
        <div>
          <Eyebrow className='mb-1.5'>Fusha e kulmit (opsionale)</Eyebrow>
          <div className='flex flex-wrap gap-1.5'>
            {roof.fields.map((f) => (
              <PlaceChip
                key={f.label}
                active={place === f.label}
                onClick={() => {
                  setPlace(place === f.label ? null : f.label);
                  setStrings([]);
                  setVoc([]);
                }}
              >
                {fieldName(f.label)}
              </PlaceChip>
            ))}
          </div>
          {hasStringPlace && place && (
            <>
              <Eyebrow className='mb-1.5 mt-3'>
                Stringjet e {fieldName(place)} (opsionale)
              </Eyebrow>
              <div className='flex flex-wrap gap-1.5'>
                {fieldStrings.map((s) => (
                  <PlaceChip
                    key={s.name}
                    active={strings.includes(s.name)}
                    title={s.name}
                    onClick={() => setStrings(toggle(strings, s.name))}
                  >
                    {stringShort(s.name)}
                  </PlaceChip>
                ))}
              </div>
            </>
          )}
          {isPanels && place && (
            <>
              <Eyebrow className='mb-1.5 mt-3'>
                Voc i matur sot (stringjet e mbyllura)
              </Eyebrow>
              <div className='flex flex-wrap gap-1.5'>
                {fieldStrings
                  .filter((s) => !s.vocMeasured)
                  .map((s) => (
                    <PlaceChip
                      key={s.name}
                      active={voc.includes(s.name)}
                      title={s.name}
                      onClick={() => setVoc(toggle(voc, s.name))}
                    >
                      {stringShort(s.name)}
                    </PlaceChip>
                  ))}
              </div>
            </>
          )}
          <div className='mt-1.5 text-xs text-tertiary'>
            Pa zgjedhje, sasia shpërndahet automatikisht në zonat e radhës. Emri
            i stringut: 1.03 = INV1-S03.
          </div>
        </div>
      )}

      {phase && (isTables || isSegments) && (
        <div>
          <Eyebrow className='mb-1.5'>
            {isTables ? 'Tabela (opsionale)' : 'Segmenti (opsional)'}
          </Eyebrow>
          <div className='flex flex-wrap gap-1.5'>
            {(isTables
              ? phase.tableLabels.map((label) => ({ value: label, label }))
              : segmentOptions
            ).map((option) => {
              const active = place === option.value;
              return (
                <button
                  key={option.value}
                  type='button'
                  aria-pressed={active}
                  onClick={() => setPlace(active ? null : option.value)}
                  className={cx(
                    'rounded-full px-2.5 py-1 text-xs font-semibold ring-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
                    active
                      ? 'bg-navy-fg text-canvas ring-transparent'
                      : 'bg-surface text-default ring-line hover:ring-line-strong',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <div className='mt-1.5 text-xs text-tertiary'>
            Pa zgjedhje, sasia shpërndahet automatikisht në{' '}
            {isTables ? 'tabelat' : 'segmentet'} e radhës.
          </div>
        </div>
      )}

      <div>
        <Eyebrow className='mb-1.5'>
          Fotot{' '}
          <span className='font-medium normal-case tracking-normal text-tertiary'>
            (min. {minPhotos}
            {minPhotos > 1 ? ' për fazat e kanalit' : ''})
          </span>
        </Eyebrow>
        <div className='grid grid-cols-3 gap-2 sm:grid-cols-4'>
          {photos.map((photo, i) => (
            <div key={photo.clientPhotoId} className='relative'>
              <img
                src={photo.previewUrl}
                alt={`Foto ${i + 1}`}
                className='aspect-square w-full rounded-[10px] object-cover'
              />
              <button
                type='button'
                aria-label={`Hiq foton ${i + 1}`}
                onClick={() => removePhoto(photo.clientPhotoId)}
                className='absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-navy text-on-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
              >
                <IconX size={16} aria-hidden />
              </button>
            </div>
          ))}
          <FileButton
            onChange={(files) => void addPhotos(files)}
            accept={ACCEPT}
            multiple
            // A phone opens the camera; a computer its file picker.
            inputProps={{ capture: 'environment' } as never}
          >
            {(props) => (
              <button
                {...props}
                type='button'
                disabled={photos.length + preparing >= MAX_PHOTOS}
                className='grid aspect-square place-items-center rounded-[10px] border border-dashed border-line-strong bg-surface-muted text-secondary hover:text-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50'
              >
                <span className='flex flex-col items-center gap-1 text-xs font-semibold'>
                  <IconCamera size={22} aria-hidden />
                  {preparing ? 'Duke përgatitur…' : 'Shto foto'}
                </span>
              </button>
            )}
          </FileButton>
        </div>
      </div>

      <Textarea
        label='Shënim'
        placeholder='p.sh. pila B7-4 hasi gur në 1,1 m'
        autosize
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
      />
      <Switch
        size='md'
        color='danger'
        label='Ka problem që ndalon punën — njofto Rronin menjëherë'
        checked={hasProblem}
        onChange={(e) => setHasProblem(e.currentTarget.checked)}
      />
      {hasProblem && (
        <Textarea
          label='Problemi'
          placeholder='Çfarë ndalon punën?'
          autosize
          minRows={2}
          value={problemText}
          onChange={(e) => setProblemText(e.currentTarget.value)}
          data-autofocus
        />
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
          <b>Paralajmërim nga serveri:</b>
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
      {formError && (
        <Banner tone='bad' role='alert'>
          {formError}
        </Banner>
      )}
    </div>
  );

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className='flex flex-col'>
      {field}
      <div
        className={cx(
          'mt-5 flex gap-2.5',
          layout === 'page'
            ? 'sticky bottom-0 -mx-4 border-t border-line bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3'
            : 'justify-end',
        )}
      >
        <Button
          variant='default'
          size={layout === 'page' ? 'lg' : 'md'}
          onClick={onCancel}
          className={layout === 'page' ? 'flex-1' : undefined}
        >
          Anulo
        </Button>
        {pending ? (
          <Button
            type='button'
            size={layout === 'page' ? 'lg' : 'md'}
            color='warning'
            loading={sending}
            leftSection={<IconCheck size={16} aria-hidden />}
            onClick={() => void send(pending)}
            className={layout === 'page' ? 'flex-[2]' : undefined}
          >
            Dërgo gjithsesi
          </Button>
        ) : (
          <Button
            type='submit'
            size={layout === 'page' ? 'lg' : 'md'}
            loading={sending}
            disabled={preparing > 0}
            leftSection={<IconCheck size={16} aria-hidden />}
            className={layout === 'page' ? 'flex-[2]' : undefined}
          >
            Dërgo raportin
          </Button>
        )}
      </div>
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

export default ReportForm;
