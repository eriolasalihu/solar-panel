import { Box, Button, NumberInput, Text } from '@mantine/core';
import { IconCalendarEvent, IconDeviceFloppy } from '@tabler/icons-react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useState } from 'react';
import { useSaveFieldSchedule } from '@/api/queries';
import { Card, DayInput, SectionHeader } from '@/components/common';
import {
  ENGINEER_BUTTON,
  FIELD_CRITICAL_PHASES,
  FIELD_PHASE_SHORT,
  fieldPct,
  fieldPhaseNumber,
} from '@/config';
import {
  FieldPhaseStatus,
  type FieldPhaseDetail,
  type FieldPhaseKey,
} from '@/interfaces';
import { formatDate, toApiDate } from '@/utils';

type Row = {
  plannedStart: string | null;
  plannedEnd: string | null;
  total: number | null;
};

const rowOf = (p: FieldPhaseDetail): Row => ({
  plannedStart: p.plannedStart,
  plannedEnd: p.plannedEnd,
  total: p.total,
});

const days = (a: string, b: string) =>
  differenceInCalendarDays(parseISO(b), parseISO(a));

type GanttProps = {
  phases: FieldPhaseDetail[];
  rows: Record<FieldPhaseKey, Row>;
};

/**
 * The phases on a timeline, as in the PDF (J1–J15, overlapping): the
 * planned bar, filled by progress; critical phases in sun yellow, a late
 * one in red; a line for today.
 */
const MiniGantt = ({ phases, rows }: GanttProps) => {
  const dated = phases.filter(
    (p) => rows[p.phase].plannedStart && rows[p.phase].plannedEnd,
  );
  if (dated.length === 0) {
    return (
      <Text className='text-base text-secondary'>
        Vendos datat e fazave që të shihet grafiku.
      </Text>
    );
  }
  const starts = dated.map((p) => rows[p.phase].plannedStart as string).sort();
  const ends = dated.map((p) => rows[p.phase].plannedEnd as string).sort();
  const first = starts[0] ?? '';
  const last = ends.at(-1) ?? first;
  const span = Math.max(1, days(first, last) + 1);
  const today = days(first, toApiDate(new Date()));
  const pos = (n: number) => `${(n / span) * 100}%`;

  return (
    <Box>
      <Box className='mb-1 flex justify-between pl-[5.5rem] text-[11px] tabular-nums text-tertiary'>
        <span>{formatDate(first, 'd MMM')}</span>
        <span>{span} ditë</span>
        <span>{formatDate(last, 'd MMM')}</span>
      </Box>
      <Box
        component='ol'
        className='flex flex-col gap-1.5'
        aria-label='Grafiku i fazave'
      >
        {phases.map((p) => {
          const r = rows[p.phase];
          const has = r.plannedStart && r.plannedEnd;
          const left = has ? days(first, r.plannedStart as string) : 0;
          const width = has
            ? days(r.plannedStart as string, r.plannedEnd as string) + 1
            : 0;
          const late = p.late && p.status !== FieldPhaseStatus.DONE;
          const critical = FIELD_CRITICAL_PHASES.has(p.phase);
          const pct = fieldPct(p.pct);
          return (
            <li key={p.phase} className='flex items-center gap-2'>
              <Text
                component='span'
                className='w-20 shrink-0 truncate text-[13px] font-medium text-default'
              >
                {fieldPhaseNumber(p.phase)}. {FIELD_PHASE_SHORT[p.phase]}
              </Text>
              <span className='relative block h-4 flex-1 rounded bg-surface-muted'>
                {today >= 0 && today < span && (
                  <span
                    aria-hidden
                    className='absolute inset-y-[-3px] z-[1] w-[2px] bg-accent'
                    style={{ left: pos(today) }}
                  />
                )}
                {has && (
                  <span
                    title={`${FIELD_PHASE_SHORT[p.phase]}: ${formatDate(r.plannedStart as string, 'd MMM')} – ${formatDate(r.plannedEnd as string, 'd MMM')} · ${pct}%`}
                    className={`absolute inset-y-0 overflow-hidden rounded ring-1 ${
                      late
                        ? 'bg-danger-soft ring-danger-line'
                        : critical
                          ? 'bg-accent-soft ring-accent'
                          : 'bg-primary-soft ring-primary/30'
                    }`}
                    style={{ left: pos(left), width: pos(width) }}
                  >
                    <span
                      className={`absolute inset-y-0 left-0 ${
                        late
                          ? 'bg-danger-solid'
                          : p.status === FieldPhaseStatus.DONE
                            ? 'bg-success-solid'
                            : 'bg-navy'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </Box>
    </Box>
  );
};

/**
 * "Afatet": the planned start and end of each phase (and the target of
 * the counted ones), with the mini Gantt above. Only changed phases are
 * saved.
 */
const PhaseSchedule = ({
  projectId,
  phases,
}: {
  projectId: number;
  phases: FieldPhaseDetail[];
}) => {
  const save = useSaveFieldSchedule();
  const initial = Object.fromEntries(
    phases.map((p) => [p.phase, rowOf(p)]),
  ) as Record<FieldPhaseKey, Row>;
  const [rows, setRows] = useState(initial);
  const [editing, setEditing] = useState(false);

  const set = (phase: FieldPhaseKey, patch: Partial<Row>) =>
    setRows((prev) => ({ ...prev, [phase]: { ...prev[phase], ...patch } }));

  const changed = phases.filter((p) => {
    const a = rowOf(p);
    const b = rows[p.phase];
    return (
      a.plannedStart !== b.plannedStart ||
      a.plannedEnd !== b.plannedEnd ||
      a.total !== b.total
    );
  });

  return (
    <Card className='flex flex-col gap-4'>
      <SectionHeader
        title='Afatet e fazave'
        description='Fazat mbivendosen: disa ecin njëkohësisht.'
        order={3}
        size='sm'
        action={
          !editing && (
            <Button
              variant='subtle'
              size='md'
              leftSection={<IconCalendarEvent size={18} aria-hidden />}
              onClick={() => setEditing(true)}
              {...ENGINEER_BUTTON.inkText}
            >
              Ndrysho
            </Button>
          )
        }
      />
      <MiniGantt phases={phases} rows={rows} />
      {editing && (
        <>
          <Box component='ul' className='flex flex-col gap-3'>
            {phases.map((p) => (
              <Box
                component='li'
                key={p.phase}
                className='grid grid-cols-2 gap-2 rounded-xl bg-surface-muted p-3 ring-1 ring-line sm:grid-cols-[8rem_1fr_1fr_8rem] sm:items-end'
              >
                <Text className='col-span-2 text-base font-semibold text-default sm:col-span-1 sm:pb-2'>
                  {fieldPhaseNumber(p.phase)}. {FIELD_PHASE_SHORT[p.phase]}
                </Text>
                <DayInput
                  label='Fillon'
                  value={rows[p.phase].plannedStart}
                  onChange={(v) => set(p.phase, { plannedStart: v })}
                  clearable
                />
                <DayInput
                  label='Mbaron'
                  value={rows[p.phase].plannedEnd}
                  onChange={(v) => set(p.phase, { plannedEnd: v })}
                  minDate={rows[p.phase].plannedStart ?? undefined}
                  clearable
                />
                {p.unit ? (
                  <NumberInput
                    label={`Gjithsej (${p.unit})`}
                    min={0}
                    inputMode='numeric'
                    value={rows[p.phase].total ?? ''}
                    onChange={(v) =>
                      set(p.phase, { total: typeof v === 'number' ? v : null })
                    }
                  />
                ) : (
                  <span className='max-sm:hidden' />
                )}
              </Box>
            ))}
          </Box>
          <Box className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
            <Button
              variant='default'
              size='lg'
              onClick={() => {
                setRows(initial);
                setEditing(false);
              }}
            >
              Anulo
            </Button>
            <Button
              size='lg'
              leftSection={<IconDeviceFloppy size={20} aria-hidden />}
              disabled={changed.length === 0}
              loading={save.isPending}
              onClick={() =>
                save.mutate(
                  changed.map((p) => {
                    const { total, ...dates } = rows[p.phase];
                    return {
                      projectId,
                      phase: p.phase,
                      ...dates,
                      ...(p.unit && total !== p.total ? { total } : {}),
                    };
                  }),
                  { onSuccess: () => setEditing(false) },
                )
              }
              {...ENGINEER_BUTTON.ink}
            >
              Ruaj afatet
            </Button>
          </Box>
        </>
      )}
    </Card>
  );
};

export default PhaseSchedule;
