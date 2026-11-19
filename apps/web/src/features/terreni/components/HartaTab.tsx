import { Skeleton } from '@mantine/core';
import { cx } from '@/components/common';
import { formatQty } from '@/features/terreni/format';
import type {
  HartaView,
  PhaseView,
  TableView,
} from '@/features/terreni/shared';
import { Banner, TCard } from '@/features/terreni/components';
import RoofHarta from './RoofHarta';

const STEP_NAMES = [
  'pa filluar',
  'pila',
  'beams',
  'purlina',
  'X të shkurtër',
  'X të gjatë',
  'bulonat ✓ (tabela e përfunduar)',
];

/** The structure's six steps, light to ink; 0 = not started. */
const LEVEL: string[] = [
  'bg-line text-secondary',
  'bg-primary/15 text-default',
  'bg-primary/30 text-default',
  'bg-primary/45 text-default',
  'bg-primary/60 text-on-primary',
  'bg-primary/80 text-on-primary',
  'bg-navy-fg text-canvas',
];

const Cell = ({
  label,
  className,
  title,
  children,
}: {
  label: string;
  className?: string;
  title: string;
  children?: React.ReactNode;
}) => (
  <div
    title={title}
    className={cx(
      'relative grid h-9 place-items-center overflow-hidden rounded-lg text-[11px] font-bold',
      className,
    )}
  >
    {children}
    <span className='relative'>{label}</span>
  </div>
);

const Blocks = ({
  harta,
  cell,
}: {
  harta: HartaView;
  cell: (table: TableView) => React.ReactNode;
}) => (
  <div className='grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(300px,1fr))]'>
    {harta.blocks.map((block) => (
      <TCard key={block.id} className='px-5 py-4'>
        <h4 className='flex items-baseline gap-2.5 text-[15px] font-bold text-default'>
          Blloku {block.id}{' '}
          <span className='text-[13px] font-medium text-secondary'>
            {block.tables} tabela
          </span>
        </h4>
        <div className='mt-3 grid grid-cols-7 gap-1.5'>
          {harta.tables.filter((t) => t.block === block.id).map(cell)}
        </div>
      </TCard>
    ))}
  </div>
);

const Legend = ({
  items,
}: {
  items: { swatch: string; text: string; round?: boolean }[];
}) => (
  <TCard className='flex flex-wrap gap-x-4 gap-y-2.5 px-5 py-4 text-xs text-secondary'>
    {items.map((item) => (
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
  </TCard>
);

const Segments = ({
  label,
  sub,
  metres,
  total,
  segmentLength,
  doneClass,
}: {
  label: string;
  sub: string;
  metres: number;
  total: number;
  segmentLength: number;
  doneClass: string;
}) => {
  const n = Math.max(1, Math.ceil(total / segmentLength));
  return (
    <>
      <div className='flex items-center gap-1.5 text-[12.5px] font-semibold text-default'>
        {label}{' '}
        <span className='text-[11.5px] font-medium text-secondary'>{sub}</span>
      </div>
      <div
        className='grid gap-[3px]'
        style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: n }, (_, i) => {
          const a = i * segmentLength;
          const b = Math.min(total, (i + 1) * segmentLength);
          const cls =
            metres >= b ? doneClass : metres > a ? 'bg-primary/40' : 'bg-line';
          return (
            <i
              key={i}
              title={`${a}–${b} m`}
              className={cx('block h-3.5 rounded-[3px]', cls)}
            />
          );
        })}
      </div>
    </>
  );
};

/**
 * The "Harta" tab: for the structure (8.3) every table coloured by its
 * last step done; for the panels (8.4) the fill per table and a green dot
 * for tested clamps; for the trench (8.6, 8.7) the segments of 50 m per
 * layer; for any other phase the plain plan of the blocks.
 */
const HartaTab = ({
  phase,
  harta,
  loading,
}: {
  phase: PhaseView;
  harta: HartaView | undefined;
  loading: boolean;
}) => {
  if (loading || !harta) {
    return (
      <div
        className='flex flex-col gap-4'
        aria-busy='true'
        aria-label='Duke u ngarkuar'
      >
        <Skeleton height={52} radius={14} />
        <div className='grid gap-4 md:grid-cols-3'>
          <Skeleton height={150} radius={18} />
          <Skeleton height={150} radius={18} />
          <Skeleton height={150} radius={18} />
        </div>
      </div>
    );
  }

  // A roof project: fields → strings instead of blocks → tables.
  if (harta.roof) return <RoofHarta phase={phase} roof={harta.roof} />;

  if (phase.code === 'F3') {
    return (
      <div className='flex flex-col gap-4'>
        <Banner tone='info'>
          <b>Harta e konstruksionit</b> — çdo tabelë ngjyroset sipas hapit të
          fundit të kryer (1 → 6). Tabela quhet e përfunduar vetëm pas testimit
          të bulonave.
        </Banner>
        <Blocks
          harta={harta}
          cell={(t) => (
            <Cell
              key={t.label}
              label={t.label}
              title={`${t.label}: ${STEP_NAMES[t.structureStep]}`}
              className={LEVEL[t.structureStep] ?? LEVEL[0]}
            />
          )}
        />
        <Legend
          items={STEP_NAMES.map((name, i) => ({
            swatch: LEVEL[i]?.split(' ')[0] ?? '',
            text: i ? `${i}. ${name}` : name,
          }))}
        />
      </div>
    );
  }

  if (phase.code === 'F4') {
    const perTable = Math.max(1, Math.round(harta.panelsPerTable));
    return (
      <div className='flex flex-col gap-4'>
        <Banner tone='info'>
          <b>Harta e paneleve</b> — mbushja tregon panelet e montuara në tabelë
          ({perTable} panele / tabelë); pika e gjelbër = bulonat e mesoreve dhe
          fundoreve të testuara.
        </Banner>
        <Blocks
          harta={harta}
          cell={(t) => {
            const full = t.panelsMounted >= perTable;
            return (
              <Cell
                key={t.label}
                label={t.label}
                title={`${t.label}: ${t.panelsMounted}/${perTable} panele`}
                className={cx('bg-line', full ? 'text-canvas' : 'text-default')}
              >
                <i
                  className='absolute inset-y-0 left-0 bg-navy-fg'
                  style={{
                    width: `${Math.round((t.panelsMounted / perTable) * 100)}%`,
                  }}
                />
                {t.clampsChecked && (
                  <span
                    aria-label='bulonat e testuara'
                    className='absolute right-[3px] top-[3px] h-2.5 w-2.5 rounded-full border-[1.5px] border-surface bg-success-solid'
                  />
                )}
              </Cell>
            );
          }}
        />
        <Legend
          items={[
            { swatch: 'bg-line', text: 'pa panele' },
            { swatch: 'bg-navy-fg', text: 'panele të montuara' },
            {
              swatch: 'bg-success-solid',
              text: 'bulonat e testuara',
              round: true,
            },
          ]}
        />
      </div>
    );
  }

  if (phase.code === 'F6' || phase.code === 'F7') {
    const { trench } = harta;
    const total = trench.totalM;
    const steps = phase.steps;
    return (
      <div className='flex flex-col gap-4'>
        <Banner tone='info'>
          <b>Harta e kanalit</b> — gjatësia {formatQty(total)} m e ndarë në
          segmente {trench.segmentLength} m, nga tabelat drejt trafostacionit.{' '}
          {phase.code === 'F7' &&
            'Një segment mbulohet vetëm kur ka të 7 shtresat.'}
        </Banner>
        <TCard className='px-5 py-4'>
          <div className='grid items-center gap-x-3 gap-y-2.5 text-[12.5px] md:grid-cols-[190px_1fr]'>
            {phase.code === 'F6' ? (
              <Segments
                label='Kanal i hapur'
                sub={`${formatQty(trench.openM)} / ${formatQty(total)} m`}
                metres={trench.openM}
                total={total}
                segmentLength={trench.segmentLength}
                doneClass='bg-primary'
              />
            ) : (
              steps.map((step, i) => (
                <Segments
                  key={step.code}
                  label={`${i + 1}. ${step.shortTitle ?? step.title}`}
                  sub={`${formatQty(trench.layersM[i] ?? 0)} m`}
                  metres={trench.layersM[i] ?? 0}
                  total={total}
                  segmentLength={trench.segmentLength}
                  doneClass={
                    i === steps.length - 1 ? 'bg-navy-fg' : 'bg-primary'
                  }
                />
              ))
            )}
            <div className='flex justify-between text-[11px] text-tertiary md:col-start-2'>
              <span>0 m</span>
              <span>{formatQty(total / 2)} m</span>
              <span>{formatQty(total)} m</span>
            </div>
          </div>
          <div className='mt-3.5 flex flex-wrap gap-x-4 gap-y-2 text-xs text-secondary'>
            <span>
              <i className='mr-1.5 inline-block h-3 w-3 rounded-[3px] bg-line align-[-2px]' />
              pa filluar
            </span>
            <span>
              <i className='mr-1.5 inline-block h-3 w-3 rounded-[3px] bg-primary/40 align-[-2px]' />
              segment i pjesshëm
            </span>
            <span>
              <i className='mr-1.5 inline-block h-3 w-3 rounded-[3px] bg-primary align-[-2px]' />
              i kryer
            </span>
            {phase.code === 'F7' && (
              <span>
                <i className='mr-1.5 inline-block h-3 w-3 rounded-[3px] bg-navy-fg align-[-2px]' />
                kanali i mbuluar
              </span>
            )}
          </div>
        </TCard>
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-4'>
      <Banner tone='info'>
        Faza{' '}
        <b>
          {phase.nr} {phase.shortTitle}
        </b>{' '}
        nuk raportohet sipas tabelave; harta tregon vetëm planin e blloqeve.
      </Banner>
      <Blocks
        harta={harta}
        cell={(t) => (
          <Cell
            key={t.label}
            label={t.label}
            title={t.label}
            className={LEVEL[0] ?? ''}
          />
        )}
      />
    </div>
  );
};

export default HartaTab;
