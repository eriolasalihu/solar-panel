import { IconCheck } from '@tabler/icons-react';
import { cx } from '@/components/common';
import { formatPct, formatQty } from '@/features/terreni/format';
import {
  fieldName,
  type PhaseView,
  type RoofFieldState,
  roofFieldSummary,
  type RoofStringState,
  type RoofView,
  stringShort,
} from '@/features/terreni/shared';
import { Banner, Bar, Chip, Tag, TCard } from '@/features/terreni/components';

// The Harta of a roof project (SPEC-terreni-kulm §6.3): one card per roof
// field with its strings, 7 cells a row. The cell's name is the short
// string name (1.03 = INV1-S03); its colour depends on the phase picked.

type Swatch = { swatch: string; text: string; round?: boolean };

const CELL = {
  idle: 'bg-line text-secondary',
  light: 'bg-primary/25 text-default',
  mid: 'bg-primary text-on-primary',
  ink: 'bg-navy-fg text-canvas',
} as const;

const NAME_NOTE = 'Emri në kuti është stringu: 1.03 = INV1-S03.';

interface Mode {
  intro: React.ReactNode;
  legend: Swatch[];
  cell: (
    s: RoofStringState,
    field: RoofFieldState,
    index: number,
    count: number,
  ) => { className: string; title: string; dot?: boolean };
  chips: (
    field: RoofFieldState,
    sum: ReturnType<typeof roofFieldSummary>,
  ) => React.ReactNode;
  line: (
    field: RoofFieldState,
    sum: ReturnType<typeof roofFieldSummary>,
  ) => { text: string; pct: number };
}

const ratio = (done: number, target: number) =>
  target > 0 ? Math.min(1, done / target) : 0;

const Done = ({ children }: { children: React.ReactNode }) => (
  <Chip tone='success' icon={IconCheck}>
    {children}
  </Chip>
);

function modeFor(phase: PhaseView, roof: RoofView): Mode | null {
  const title = (
    <b>
      Faza {phase.nr} {phase.shortTitle}
    </b>
  );
  if (phase.code === 'F2') {
    return {
      intro: (
        <>
          {title} raportohet për fushë: harta tregon zonat e stringjeve dhe dy
          inspektimet. {NAME_NOTE}
        </>
      ),
      legend: [
        { swatch: 'bg-line', text: 'Pa filluar' },
        { swatch: 'bg-primary/25', text: 'U-profila të montuar' },
        { swatch: 'bg-primary', text: 'Fundore dhe mesore të vendosura' },
        { swatch: 'bg-navy-fg', text: 'E inspektuar (7.2.4 dhe 7.2.5)' },
      ],
      cell: (s, f, index, count) => {
        // U-profiles are counted per field: the zones fill in string order.
        const covered = Math.floor(
          count * ratio(f.uprofilaDone, f.uprofilaTarget) + 1e-9,
        );
        const mounted = index < covered;
        const inspected = f.boltsInspected && f.roofInspected;
        const clamps = f.endClamps && f.midClamps;
        return mounted && inspected
          ? { className: CELL.ink, title: `${s.name}: e inspektuar` }
          : mounted && clamps
            ? {
                className: CELL.mid,
                title: `${s.name}: fundore dhe mesore të vendosura`,
              }
            : mounted
              ? {
                  className: CELL.light,
                  title: `${s.name}: U-profila të montuar`,
                }
              : { className: CELL.idle, title: `${s.name}: pa filluar` };
      },
      chips: (f) =>
        f.boltsInspected || f.roofInspected ? (
          <>
            {f.boltsInspected && <Done>Bulonat</Done>}
            {f.roofInspected && <Done>Rrjedhja</Done>}
          </>
        ) : f.uprofilaDone > 0 ? (
          <Chip tone='warning'>Inspektimet në pritje</Chip>
        ) : (
          <Chip tone='soft'>Pa filluar</Chip>
        ),
      line: (f) => ({
        text: `${formatQty(f.uprofilaDone)} / ${formatQty(f.uprofilaTarget)} U-profila`,
        pct: ratio(f.uprofilaDone, f.uprofilaTarget),
      }),
    };
  }
  if (phase.code === 'F3') {
    return {
      intro: (
        <>
          {title} raportohet për string, sipas emërtimeve të projektit.{' '}
          {NAME_NOTE}
        </>
      ),
      legend: [
        { swatch: 'bg-line', text: 'Pa kabllo DC' },
        { swatch: 'bg-primary', text: 'Kabllot DC të shtrira' },
      ],
      cell: (s) =>
        s.dcLaid
          ? { className: CELL.mid, title: `${s.name}: kabllo DC e shtrirë` }
          : { className: CELL.idle, title: `${s.name}: pa kabllo DC` },
      chips: (f) =>
        f.boltsInspected && f.roofInspected ? (
          <Done>Konstruksioni i inspektuar</Done>
        ) : (
          <Chip tone='soft'>Inspektimet në pritje</Chip>
        ),
      line: (_f, sum) => ({
        text: `${sum.stringsLaid} / ${sum.strings} stringje`,
        pct: ratio(sum.stringsLaid, sum.strings),
      }),
    };
  }
  if (phase.code === 'F4') {
    return {
      intro: (
        <>
          {title} raportohet për string: {roof.panelsPerString} panele për
          string, me matjen e Voc sapo mbyllet stringu. {NAME_NOTE}
        </>
      ),
      legend: [
        { swatch: 'bg-line', text: 'Pa kabllo DC' },
        { swatch: 'bg-primary/25', text: 'Kabllot DC të shtrira (7.3)' },
        { swatch: 'bg-primary', text: 'Montimi në vijim' },
        {
          swatch: 'bg-navy-fg',
          text: `Panelet e montuara (${roof.panelsPerString} / string)`,
        },
        { swatch: 'bg-success-solid', text: 'Voc i matur', round: true },
      ],
      cell: (s) => {
        const count = `${s.panelsMounted}/${s.panelsTarget} panele`;
        const full = s.panelsTarget > 0 && s.panelsMounted >= s.panelsTarget;
        return {
          className: full
            ? CELL.ink
            : s.panelsMounted > 0
              ? CELL.mid
              : s.dcLaid
                ? CELL.light
                : CELL.idle,
          title: `${s.name}: ${count}${s.vocMeasured ? ' · Voc i matur' : ''}`,
          dot: s.vocMeasured,
        };
      },
      chips: (f, sum) =>
        sum.stringsLaid === sum.strings && sum.strings > 0 ? (
          <>
            <Done>Kabllot DC</Done>
            <Chip tone='primary'>{sum.stringsWithVoc} stringje me Voc</Chip>
            {f.clampBoltsTested && <Done>Bulonat e testuar</Done>}
          </>
        ) : sum.stringsLaid > 0 ? (
          <Chip tone='soft'>
            Kabllot DC: {sum.stringsLaid} / {sum.strings}
          </Chip>
        ) : f.uprofilaDone > 0 ? (
          <Chip tone='soft'>Kabllot DC: pa shtrirë</Chip>
        ) : (
          <Chip tone='soft'>Konstruksioni: pa filluar</Chip>
        ),
      line: (_f, sum) => ({
        text: `${formatQty(sum.panelsMounted)} / ${formatQty(sum.panelsTarget)} panele`,
        pct: ratio(sum.panelsMounted, sum.panelsTarget),
      }),
    };
  }
  if (phase.code === 'F5') {
    return {
      intro: (
        <>
          {title}: harta tregon stringjet e lidhura në inverterin e tyre (pas
          hapit 7.5.5). {NAME_NOTE}
        </>
      ),
      legend: [
        { swatch: 'bg-line', text: 'Pa lidhur' },
        { swatch: 'bg-primary/25', text: 'Voc i matur, gati për lidhje' },
        { swatch: 'bg-navy-fg', text: 'I lidhur në inverter (7.5.5)' },
      ],
      cell: (s) =>
        s.connected
          ? {
              className: CELL.ink,
              title: `${s.name}: i lidhur në INV${s.inverter}`,
            }
          : s.vocMeasured
            ? {
                className: CELL.light,
                title: `${s.name}: Voc i matur, gati për lidhje`,
              }
            : { className: CELL.idle, title: `${s.name}: pa lidhur` },
      chips: () => null,
      line: (_f, sum) => ({
        text: `${sum.stringsConnected} / ${sum.strings} stringje të lidhura`,
        pct: ratio(sum.stringsConnected, sum.strings),
      }),
    };
  }
  return null;
}

/** 7.5: one line per inverter — mounted, DC strings connected, AC. */
const Inverters = ({ phase, roof }: { phase: PhaseView; roof: RoofView }) => {
  const qty = (code: string) =>
    phase.steps.find((s) => s.code === code)?.doneQty ?? 0;
  const mounted = qty('F5.2');
  const ac = qty('F5.6');
  return (
    <TCard className='px-5 py-4'>
      <h4 className='text-[15px] font-bold text-default'>Inverterët</h4>
      <ul className='mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3'>
        {roof.stringsPerInverter.map((count, i) => {
          const nr = i + 1;
          const connected = roof.strings.filter(
            (s) => s.inverter === nr && s.connected,
          ).length;
          return (
            <li
              key={nr}
              className='flex flex-wrap items-center gap-2 rounded-xl bg-surface-muted px-3 py-2.5'
            >
              <b className='mr-1 text-[13.5px] text-default'>INV{nr}</b>
              <Chip tone={nr <= mounted ? 'success' : 'soft'}>
                {nr <= mounted ? 'i montuar' : 'pa montuar'}
              </Chip>
              <Chip tone={connected >= count && count > 0 ? 'success' : 'soft'}>
                DC {connected} / {count}
              </Chip>
              <Chip tone={nr <= ac ? 'success' : 'soft'}>
                AC {nr <= ac ? '✓' : '—'}
              </Chip>
            </li>
          );
        })}
      </ul>
    </TCard>
  );
};

const RoofHarta = ({ phase, roof }: { phase: PhaseView; roof: RoofView }) => {
  const mode = modeFor(phase, roof);
  return (
    <div className='flex flex-col gap-4'>
      <Banner tone='info'>
        {mode ? (
          mode.intro
        ) : (
          <>
            Faza{' '}
            <b>
              {phase.nr} {phase.shortTitle}
            </b>{' '}
            nuk raportohet sipas fushave; harta tregon vetëm fushat e kulmit dhe
            stringjet e tyre.
          </>
        )}
      </Banner>
      <div className='grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(240px,1fr))]'>
        {roof.fields.map((field) => {
          const strings = roof.strings.filter(
            (s) => s.fieldLabel === field.label,
          );
          const sum = roofFieldSummary(field, roof.strings);
          const line = mode?.line(field, sum);
          return (
            <TCard key={field.label} className='px-5 py-4'>
              <div className='flex flex-wrap items-start justify-between gap-2'>
                <div>
                  <h4 className='text-[15px] font-bold text-default'>
                    {fieldName(field.label)}
                  </h4>
                  <div className='text-[13px] text-secondary'>
                    {sum.strings} stringje · {formatQty(sum.panelsTarget)}{' '}
                    panele
                  </div>
                </div>
              </div>
              {mode && (
                <div className='mt-2.5 flex flex-wrap gap-1.5 empty:hidden'>
                  {mode.chips(field, sum)}
                </div>
              )}
              {line && (
                <>
                  <div className='mt-3 text-[12.5px] font-bold tabular-nums text-default'>
                    {line.text} · {formatPct(line.pct)}
                  </div>
                  <Bar
                    pct={line.pct}
                    thin
                    tone={line.pct >= 1 ? 'success' : 'primary'}
                    className='mt-1.5'
                  />
                </>
              )}
              <div className='mt-3 grid grid-cols-7 gap-1.5'>
                {strings.map((s, index) => {
                  const cell = mode?.cell(s, field, index, strings.length) ?? {
                    className: CELL.idle,
                    title: s.name,
                  };
                  return (
                    <div
                      key={s.name}
                      title={cell.title}
                      className={cx(
                        'relative grid h-9 place-items-center rounded-lg text-[11px] font-bold tabular-nums',
                        cell.className,
                      )}
                    >
                      {cell.dot && (
                        <span
                          aria-label='Voc i matur'
                          className='absolute right-[3px] top-[3px] h-2.5 w-2.5 rounded-full border-[1.5px] border-surface bg-success-solid'
                        />
                      )}
                      {stringShort(s.name)}
                    </div>
                  );
                })}
              </div>
            </TCard>
          );
        })}
      </div>
      {phase.code === 'F5' && <Inverters phase={phase} roof={roof} />}
      {mode && (
        <TCard className='px-5 py-4 text-xs text-secondary'>
          <div className='flex flex-wrap gap-x-4 gap-y-2.5'>
            {mode.legend.map((item) => (
              <span key={item.text} className='inline-flex items-center'>
                <i
                  className={cx(
                    'mr-1.5 inline-block h-3 w-3',
                    item.round ? 'rounded-full' : 'rounded-[3px]',
                    item.swatch,
                  )}
                />
                {item.text}
              </span>
            ))}
          </div>
          <p className='mt-2.5'>
            Sasia pa fushë të zgjedhur në raport shpërndahet automatikisht në
            zonat e radhës. <Tag kind='prop' />
          </p>
        </TCard>
      )}
    </div>
  );
};

export default RoofHarta;
