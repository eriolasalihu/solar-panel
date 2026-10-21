import { Box, Text } from '@mantine/core';
import { useFieldReports } from '@/api/queries';
import { Callout, Card, EmptyState, LoadState } from '@/components/common';
import {
  FIELD_PHASE_SHORT,
  FIELD_TEXT,
  TONE_DOT_CLASSES,
  type Tone,
} from '@/config';
import {
  FieldPhaseKey,
  FieldPhaseStatus,
  FieldReportStatus,
  type FieldLayoutBlock,
  type FieldReport,
} from '@/interfaces';

/** Phases whose work is counted by row on the plan. */
const ROW_PHASES = new Set([
  FieldPhaseKey.PILES,
  FieldPhaseKey.STRUCTURE,
  FieldPhaseKey.TRENCHES,
  FieldPhaseKey.PANELS,
  FieldPhaseKey.INVERTERS,
  FieldPhaseKey.TESTING,
]);

type RowState = 'done' | 'pending' | 'todo';

const ROW_TONE: Record<RowState, Tone> = {
  done: 'success',
  pending: 'warning',
  todo: 'neutral',
};

const LEGEND: { state: RowState; label: string }[] = [
  { state: 'done', label: 'E kryer (raport i pranuar)' },
  { state: 'pending', label: 'Raportuar, pret shqyrtimin' },
  { state: 'todo', label: 'Ende jo' },
];

/** Each block's rows, from the reports' zones (approved wins). */
const rowStates = (
  blocks: FieldLayoutBlock[],
  reports: FieldReport[],
  allDone: boolean,
) => {
  const map = new Map<string, RowState[]>(
    blocks.map((b) => [
      b.name,
      Array<RowState>(b.rows).fill(allDone ? 'done' : 'todo'),
    ]),
  );
  if (allDone) return map;
  reports.forEach((r) => {
    if (r.status === FieldReportStatus.RETURNED || !r.zone) return;
    const rows = map.get(r.zone.block);
    if (!rows) return;
    const from = Math.max(1, r.zone.rowsFrom ?? r.zone.rowsTo ?? 1);
    const to = Math.min(rows.length, r.zone.rowsTo ?? from);
    for (let i = from; i <= to; i += 1) {
      if (r.status === FieldReportStatus.APPROVED) rows[i - 1] = 'done';
      else if (rows[i - 1] === 'todo') rows[i - 1] = 'pending';
    }
  });
  return map;
};

type SiteMapProps = {
  projectId: number;
  blocks: FieldLayoutBlock[];
  phase: FieldPhaseKey;
  status: FieldPhaseStatus;
};

/**
 * The site as on the plan (PDF p.4): each block with its numbered rows,
 * each row split in its tables, coloured by the selected phase — done
 * where an approved report covered the row, yellow where a report waits.
 * "Kur ekipi raporton 'rreshti 14 i bllokut B', Rroni e di ku është."
 */
const SiteMap = ({ projectId, blocks, phase, status }: SiteMapProps) => {
  const byRow = ROW_PHASES.has(phase);
  const {
    data: reports = [],
    isLoading,
    isError,
  } = useFieldReports({
    projectId,
    phase,
  });

  if (blocks.length === 0) {
    return (
      <EmptyState title='Pa blloqe në plan'>
        Shto blloqet dhe rreshtat te «Plani», që harta të tregojë ku punohet.
      </EmptyState>
    );
  }

  const states = rowStates(blocks, reports, status === FieldPhaseStatus.DONE);
  const all = [...states.values()].flat();
  const doneRows = all.filter((s) => s === 'done').length;

  return (
    <Box className='flex flex-col gap-3'>
      {!byRow && (
        <Callout tone='info'>
          Faza {FIELD_PHASE_SHORT[phase]} nuk raportohet sipas rreshtave; harta
          tregon vetëm planin.
        </Callout>
      )}
      <LoadState
        loading={isLoading}
        error={isError ? FIELD_TEXT.loadError : null}
        empty={null}
        rows={2}
      >
        {byRow && (
          <Text className='text-base text-default'>
            <span className='font-semibold tabular-nums'>
              {doneRows} nga {all.length}
            </span>{' '}
            rreshta të kryer në fazën {FIELD_PHASE_SHORT[phase]}
          </Text>
        )}
        <Box className='grid gap-3 sm:grid-cols-2'>
          {blocks.map((block) => {
            const rows = states.get(block.name) ?? [];
            const tables = Math.min(16, Math.max(1, block.tablesPerRow ?? 1));
            return (
              <Card key={block.name} className='flex flex-col gap-2'>
                <Text className='text-base font-semibold text-default'>
                  Blloku {block.name}
                  <span className='ml-2 text-sm font-normal text-secondary'>
                    {block.rows} rreshta
                    {block.tablesPerRow
                      ? ` · ${block.tablesPerRow} tavolina/rresht`
                      : ''}
                  </span>
                </Text>
                <Box
                  component='ol'
                  aria-label={`Blloku ${block.name}: ${rows.filter((s) => s === 'done').length} nga ${rows.length} rreshta të kryer`}
                  className='flex flex-col gap-1'
                >
                  {rows.map((state, i) => (
                    <li key={i} className='flex items-center gap-2'>
                      <Text
                        component='span'
                        aria-hidden
                        className='w-6 shrink-0 text-right text-[11px] tabular-nums text-tertiary'
                      >
                        {i + 1}
                      </Text>
                      <span
                        className='flex h-3 flex-1 gap-[2px]'
                        title={`Rreshti ${i + 1}: ${LEGEND.find((l) => l.state === state)?.label}`}
                      >
                        {Array.from({ length: tables }, (_, t) => (
                          <span
                            key={t}
                            className={`h-full flex-1 rounded-[3px] ${
                              byRow && state !== 'todo'
                                ? TONE_DOT_CLASSES[ROW_TONE[state]]
                                : 'bg-line'
                            }`}
                          />
                        ))}
                      </span>
                    </li>
                  ))}
                </Box>
              </Card>
            );
          })}
        </Box>
        {byRow && (
          <Box component='ul' className='flex flex-wrap gap-x-4 gap-y-1'>
            {LEGEND.map((l) => (
              <Text
                component='li'
                key={l.state}
                className='flex items-center gap-1.5 text-sm text-secondary'
              >
                <span
                  aria-hidden
                  className={`h-3 w-4 rounded-[3px] ${
                    l.state === 'todo'
                      ? 'bg-line'
                      : TONE_DOT_CLASSES[ROW_TONE[l.state]]
                  }`}
                />
                {l.label}
              </Text>
            ))}
          </Box>
        )}
      </LoadState>
    </Box>
  );
};

export default SiteMap;
