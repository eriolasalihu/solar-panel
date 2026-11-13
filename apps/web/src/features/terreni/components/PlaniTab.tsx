import { Button, Modal, Switch, TextInput } from '@mantine/core';
import {
  IconCalendar,
  IconCheck,
  IconClock,
  IconPlayerPlay,
} from '@tabler/icons-react';
import { useState } from 'react';
import { DayInput } from '@/components/common';
import { cx } from '@/components/common/cx';
import {
  avatarLetters,
  formatDay,
  formatDayYear,
  formatMonthLong,
} from '../format/format';
import { useSetOption, useSetPlan, useSetQuantities } from '../queries';
import { addDays, daysBetween } from '../shared/terreni-progress';
import type {
  MemberRoleCode,
  MemberView,
  PhaseView,
  ProjectDetail,
  TemplateView,
  TerreniCapabilities,
} from '../shared/terreni-types';
import { Eyebrow, Tag, TCard, TCardHeader } from './ui';

const QUANTITY_FIELDS: { key: string; label: string }[] = [
  { key: 'panele', label: 'Panele (copë)' },
  { key: 'tabela', label: 'Tabela' },
  { key: 'pila', label: 'Pila' },
  { key: 'invertere', label: 'Inverterë' },
  { key: 'kanale', label: 'Kanale kabllosh (m)' },
  { key: 'rrethoja', label: 'Rrethoja (m)' },
  { key: 'senzore', label: 'Senzorë' },
  { key: 'stringje', label: 'Stringje' },
];

const ROLE_TEXT: Record<MemberRoleCode, string> = {
  INXHINIER: 'inxhinieri · planifikon, miraton kontrollet',
  MBIKEQYRES: 'inxhinier · mbikëqyr terrenin',
  RAPORTUES: 'raportuesi i terrenit',
};

// ---------- Quantities ----------

const QuantityInput = ({
  label,
  value,
  canEdit,
  onSave,
}: {
  label: string;
  value: number;
  canEdit: boolean;
  onSave: (next: number) => void;
}) => {
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(String(value));
  }
  const commit = () => {
    const next = Number(text.replace(',', '.'));
    if (!Number.isFinite(next) || next < 0 || next === value) {
      setText(String(value));
      return;
    }
    onSave(next);
  };
  return (
    <TextInput
      label={label}
      size='sm'
      inputMode='decimal'
      value={text}
      readOnly={!canEdit}
      onChange={(e) => setText(e.currentTarget.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      classNames={{
        label: 'text-[11.5px] font-semibold text-secondary',
        input: 'font-semibold tabular-nums',
      }}
    />
  );
};

// ---------- Plan dates ----------

const PlanEditModal = ({
  detail,
  opened,
  onClose,
}: {
  detail: ProjectDetail;
  opened: boolean;
  onClose: () => void;
}) => {
  const save = useSetPlan(detail.project.id);
  const field = detail.phases.filter((p) => p.section === 'terren');
  const [dates, setDates] = useState<
    Record<string, [string | null, string | null]>
  >(() =>
    Object.fromEntries(field.map((p) => [p.code, [p.planStart, p.planEnd]])),
  );
  const set = (code: string, index: 0 | 1, value: string | null) =>
    setDates((prev) => {
      const current = prev[code] ?? [null, null];
      const next: [string | null, string | null] = [current[0], current[1]];
      next[index] = value;
      return { ...prev, [code]: next };
    });
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title='Afatet e fazave në terren'
      size='lg'
    >
      <div className='flex flex-col divide-y divide-line'>
        {field.map((phase) => (
          <div
            key={phase.code}
            className='grid items-end gap-2 py-2.5 sm:grid-cols-[minmax(0,1fr)_170px_170px]'
          >
            <div className='text-sm font-semibold text-default'>
              <span className='mr-1.5 text-secondary'>{phase.nr}</span>
              {phase.shortTitle}
            </div>
            <DayInput
              label='Fillimi'

              clearable
              value={dates[phase.code]?.[0] ?? null}
              onChange={(v) => set(phase.code, 0, v)}
            />
            <DayInput
              label='Mbarimi'

              clearable
              value={dates[phase.code]?.[1] ?? null}
              onChange={(v) => set(phase.code, 1, v)}
            />
          </div>
        ))}
      </div>
      <div className='mt-4 flex justify-end gap-2'>
        <Button variant='default' onClick={onClose}>
          Anulo
        </Button>
        <Button
          loading={save.isPending}
          onClick={() =>
            save.mutate(
              {
                phases: field.map((p) => ({
                  code: p.code,
                  planStart: dates[p.code]?.[0] ?? null,
                  planEnd: dates[p.code]?.[1] ?? null,
                })),
              },
              { onSuccess: onClose },
            )
          }
        >
          Ruaj afatet
        </Button>
      </div>
    </Modal>
  );
};

// ---------- Gantt ----------

const Gantt = ({ phases, today }: { phases: PhaseView[]; today: string }) => {
  const planned = phases.filter((p) => p.planStart && p.planEnd);
  const starts = planned.map((p) => p.planStart as string).sort();
  const ends = planned.map((p) => p.planEnd as string).sort();
  if (starts.length === 0) {
    return (
      <div className='text-sm text-secondary'>
        Afatet e fazave në terren nuk janë caktuar ende.
      </div>
    );
  }
  const t0 = addDays(starts[0] as string, -4);
  const t1 = addDays(ends[ends.length - 1] as string, 6);
  const span = Math.max(1, daysBetween(t0, t1));
  const pos = (iso: string) =>
    Math.min(100, Math.max(0, (daysBetween(t0, iso) / span) * 100));
  const months: string[] = [];
  const [y0, m0] = t0.split('-').map(Number) as [number, number];
  let cursor = new Date(Date.UTC(y0, m0, 1));
  while (cursor < new Date(t1)) {
    months.push(cursor.toISOString().slice(0, 10));
    cursor = new Date(
      Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1),
    );
  }
  const showToday = today >= t0 && today <= t1;

  return (
    <>
      <Eyebrow className='mb-1.5 mt-[22px]'>
        Në terren · {formatDayYear(t0)} → {formatDayYear(t1)}
      </Eyebrow>
      <div className='grid grid-cols-[120px_1fr] text-[12.5px] sm:grid-cols-[200px_1fr]'>
        <div />
        <div className='relative h-[26px]'>
          {months.map((d) => (
            <span key={d}>
              <span
                className='absolute top-1 -translate-x-1/2 whitespace-nowrap text-[10.5px] text-tertiary'
                style={{ left: `${pos(d)}%` }}
              >
                {formatMonthLong(d)}
              </span>
              <i
                className='absolute -bottom-1.5 top-5 w-px bg-line'
                style={{ left: `${pos(d)}%` }}
              />
            </span>
          ))}
          {showToday && (
            <span
              className='absolute top-0.5 -translate-x-1/2 rounded-md bg-primary-soft px-1.5 py-px text-[10.5px] font-bold text-primary-fg'
              style={{ left: `${pos(today)}%` }}
            >
              Sot
            </span>
          )}
        </div>
        {phases.map((phase) => {
          const p = phase.progress;
          const na = p.status === 'nuk_aplikohet';
          const has = Boolean(phase.planStart && phase.planEnd);
          const l = has ? pos(phase.planStart as string) : 0;
          const w = has ? Math.max(1.2, pos(phase.planEnd as string) - l) : 0;
          const actW =
            p.status === 'kryer' ? w : p.pct > 0 ? Math.min(w, w * p.pct) : 0;
          return (
            <div key={phase.code} className='contents'>
              <div
                className={cx(
                  'flex items-center gap-2 overflow-hidden text-ellipsis whitespace-nowrap border-b border-line py-2 pr-2 font-semibold',
                  na ? 'font-medium text-tertiary' : 'text-default',
                )}
              >
                <span className='w-[30px] shrink-0 text-[11.5px] font-semibold text-secondary'>
                  {phase.nr}
                </span>
                <span className='truncate'>{phase.shortTitle}</span>
              </div>
              <div className='relative h-[34px] border-b border-line'>
                {showToday && (
                  <div
                    className='absolute -bottom-0.5 -top-0.5 z-[1] w-0.5 bg-primary'
                    style={{ left: `${pos(today)}%` }}
                  />
                )}
                {has ? (
                  <>
                    <div
                      title={`${formatDay(phase.planStart)} – ${formatDay(phase.planEnd)}`}
                      className={cx(
                        'absolute top-[9px] h-4 rounded-md border-[1.5px]',
                        na
                          ? 'border-dashed border-line-strong bg-transparent'
                          : p.status === 'kryer'
                            ? 'border-success-solid bg-success-soft'
                            : p.isLate
                              ? 'border-danger-solid bg-danger-soft'
                              : 'border-primary/40 bg-primary-soft',
                      )}
                      style={{ left: `${l}%`, width: `${w}%` }}
                    />
                    {!na && actW > 0 && (
                      <div
                        className={cx(
                          'absolute top-[9px] h-4 rounded-md opacity-90',
                          p.status === 'kryer'
                            ? 'bg-success-solid'
                            : 'bg-primary',
                        )}
                        style={{ left: `${l}%`, width: `${actW}%` }}
                      />
                    )}
                  </>
                ) : null}
                {(na || !has) && (
                  <span
                    className='absolute top-2 text-xs text-tertiary'
                    style={{ left: has ? `calc(${l + w}% + 8px)` : 0 }}
                  >
                    {na ? 'nuk aplikohet' : 'pa afat'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className='mt-3.5 flex flex-wrap gap-x-4 gap-y-2 text-xs text-secondary'>
        <span>
          <i className='mr-1.5 inline-block h-3 w-3 rounded-[3px] border-[1.5px] border-primary/40 bg-primary-soft align-[-2px]' />
          plani
        </span>
        <span>
          <i className='mr-1.5 inline-block h-3 w-3 rounded-[3px] bg-primary align-[-2px]' />
          progresi real
        </span>
        <span>
          <i className='mr-1.5 inline-block h-3 w-3 rounded-[3px] bg-success-solid align-[-2px]' />
          e kryer
        </span>
        <span>
          <i className='mr-1.5 inline-block h-3 w-3 rounded-[3px] border-[1.5px] border-danger-solid bg-danger-soft align-[-2px]' />
          me vonesë
        </span>
        <span>
          <i className='mr-1.5 inline-block h-3 w-3 rounded-[3px] border-[1.5px] border-dashed border-line-strong align-[-2px]' />
          nuk aplikohet
        </span>
      </div>
    </>
  );
};

// ---------- Team ----------

const Member = ({ member }: { member: MemberView }) => (
  <div className='flex items-center gap-2.5 rounded-xl bg-surface-muted px-3 py-2.5'>
    <span
      className={cx(
        'grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full text-xs font-bold text-on-primary',
        member.user.kind === 'FIELD_WORKER' ? 'bg-neutral-solid' : 'bg-primary',
      )}
      aria-hidden
    >
      {avatarLetters(member.user.fullName)}
    </span>
    <div className='min-w-0'>
      <b className='block text-[13px] text-default'>{member.user.fullName}</b>
      <span className='text-[11.5px] text-secondary'>
        {ROLE_TEXT[member.role]}
        {member.role === 'RAPORTUES' && member.user.contractor
          ? ` · ${member.user.contractor}`
          : ''}
      </span>
    </div>
  </div>
);

/**
 * The "Plani" tab: the project's options and quantities (engineers edit
 * them), the office milestones, the Gantt of the field phases with the
 * plan, the real progress and today, and the team.
 */
const PlaniTab = ({
  detail,
  template,
  capabilities,
  onPick,
}: {
  detail: ProjectDetail;
  template: TemplateView | undefined;
  capabilities: TerreniCapabilities;
  onPick: (code: string) => void;
}) => {
  const setOption = useSetOption(detail.project.id);
  const setQuantities = useSetQuantities(detail.project.id);
  const [editing, setEditing] = useState(false);
  const blueprint = detail.blueprint;
  if (!blueprint) return null;
  const para = detail.phases.filter((p) => p.section === 'para');
  const terren = detail.phases.filter((p) => p.section === 'terren');
  const options =
    template?.options ??
    Object.keys(blueprint.options).map((key) => ({
      key,
      label: key,
      documentNote: '',
      affects: [] as string[],
    }));

  return (
    <div className='flex flex-col gap-4'>
      <TCard padding={false} as='section' aria-label='Konfigurimi i projektit'>
        <div className='px-5 pt-[18px]'>
          <TCardHeader
            title='Konfigurimi i projektit'
            sub='Pjesët “në rast nevoje” të dokumentit ndizen ose fiken për çdo projekt. Fazat e fikura dalin si “nuk aplikohet”.'
          />
        </div>
        <div className='mt-3'>
          {options.map((option) => {
            const on = blueprint.options[option.key] !== false;
            return (
              <div
                key={option.key}
                className='grid grid-cols-[1fr_auto] items-center gap-3.5 border-t border-line px-5 py-3'
              >
                <div>
                  <b className='block text-[13.5px] font-bold text-default'>
                    {option.label}
                  </b>
                  <span className='text-xs text-secondary'>
                    {option.documentNote}
                    {option.affects.length
                      ? ` · ndikon: ${option.affects.join(', ')}`
                      : ''}
                  </span>
                </div>
                <Switch
                  size='md'
                  color='success'
                  checked={on}
                  disabled={!capabilities.manage || setOption.isPending}
                  aria-label={option.label}
                  onChange={(e) =>
                    setOption.mutate({
                      key: option.key,
                      value: e.currentTarget.checked,
                    })
                  }
                />
              </div>
            );
          })}
        </div>
        <div className='border-t border-line px-5 pb-5 pt-4'>
          <Eyebrow className='mb-2.5'>
            Sasitë e projektit <Tag kind='prop' />{' '}
            <span className='font-medium normal-case tracking-normal text-tertiary'>
              · nga lista e materialeve (5.4); janë objektivat e progresit
            </span>
          </Eyebrow>
          <div className='grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]'>
            {QUANTITY_FIELDS.map(({ key, label }) => (
              <QuantityInput
                key={key}
                label={label}
                value={blueprint.quantities[key] ?? 0}
                canEdit={capabilities.manage}
                onSave={(next) =>
                  setQuantities.mutate({ quantities: { [key]: next } })
                }
              />
            ))}
          </div>
        </div>
      </TCard>

      <TCard as='section' aria-label='Afatet e fazave'>
        <TCardHeader
          title='Afatet e fazave'
          sub='Fazat mbivendosen: konstruksioni prin, panelet ndjekin bllok pas blloku, kanalet ecin paralel.'
          action={
            capabilities.manage ? (
              <Button
                size='xs'
                variant='default'
                leftSection={<IconCalendar size={14} aria-hidden />}
                onClick={() => setEditing(true)}
              >
                Ndrysho
              </Button>
            ) : undefined
          }
        />
        <Eyebrow className='mb-2.5 mt-4'>
          Para terrenit · pika kontrolli
        </Eyebrow>
        <div className='grid grid-cols-2 gap-1.5 md:grid-cols-4 xl:grid-cols-7'>
          {para.map((phase) => {
            const status = phase.progress.status;
            return (
              <button
                key={phase.code}
                type='button'
                onClick={() => onPick(phase.code)}
                className={cx(
                  'min-w-0 rounded-xl border px-2.5 pb-3 pt-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
                  status === 'kryer'
                    ? 'border-success-soft bg-success-soft'
                    : status === 'ne_pune'
                      ? 'border-primary/40 bg-primary-soft'
                      : 'border-line bg-surface-muted',
                )}
              >
                <b className='line-clamp-2 block text-xs font-bold leading-tight text-default'>
                  {phase.nr}. {phase.shortTitle}
                </b>
                <span
                  className={cx(
                    'mt-1 flex items-center gap-1.5 text-[11.5px]',
                    status === 'kryer'
                      ? 'text-success-fg'
                      : status === 'ne_pune'
                        ? 'text-primary-fg'
                        : 'text-secondary',
                  )}
                >
                  {status === 'kryer' ? (
                    <>
                      <IconCheck size={13} aria-hidden />{' '}
                      {formatDay(phase.actualEnd)}
                    </>
                  ) : status === 'ne_pune' ? (
                    <>
                      <IconPlayerPlay size={13} aria-hidden /> në punë
                    </>
                  ) : (
                    <>
                      <IconClock size={13} aria-hidden /> pritet
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <Gantt phases={terren} today={detail.today} />
      </TCard>

      <TCard as='section' aria-label='Ekipi i projektit'>
        <TCardHeader
          title='Ekipi i projektit'
          sub={
            <>
              Kush raporton, kush mbikëqyr, kush vendos <Tag kind='prop' />
            </>
          }
        />
        {detail.members.length ? (
          <div className='mt-3 grid gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]'>
            {detail.members.map((member) => (
              <Member key={member.id} member={member} />
            ))}
          </div>
        ) : (
          <div className='mt-3 text-sm text-secondary'>
            Ekipi caktohet nga inxhinieri te Përdoruesit (raportuesit) dhe te
            projekti.
          </div>
        )}
      </TCard>

      {capabilities.manage && editing && (
        <PlanEditModal
          detail={detail}
          opened={editing}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
};

export default PlaniTab;
