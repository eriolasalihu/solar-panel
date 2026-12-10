import { Button, Modal, Switch, TextInput } from '@mantine/core';
import {
  IconCalendar,
  IconCheck,
  IconClock,
  IconPlayerPlay,
} from '@tabler/icons-react';
import { useState } from 'react';
import { cx, DayInput } from '@/components/common';
import { avatarLetters, formatDay } from '@/features/terreni/format';
import {
  useSetOption,
  useSetPlan,
  useSetQuantities,
} from '@/features/terreni/queries';
import {
  isRoofTemplate,
  type MemberRoleCode,
  type MemberView,
  type ProjectDetail,
  type TemplateView,
  type TerreniCapabilities,
} from '@/features/terreni/shared';
import { PhasePlanner } from '@/features/terreni/components/planner';
import { PermitCard, RoofFieldsList } from './RoofPlanParts';
import {
  Eyebrow,
  Tag,
  TCard,
  TCardHeader,
} from '@/features/terreni/components';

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

/** panele, stringje and fusha follow from the roof's fields: not typed here. */
const ROOF_FIXED_KEYS = ['panele', 'stringje', 'fusha'];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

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
 * The people the phase plan names (Fazat dhe përgjegjësit), each with how
 * many of the project's phases they hold (phases that apply only).
 */
const PlanHolders = ({ detail }: { detail: ProjectDetail }) => {
  const holders = new Map<number, { fullName: string; count: number }>();
  for (const phase of detail.phases) {
    const user = phase.responsible.user;
    if (!user || phase.progress.status === 'nuk_aplikohet') continue;
    const entry = holders.get(user.id) ?? { fullName: user.fullName, count: 0 };
    entry.count += 1;
    holders.set(user.id, entry);
  }
  const list = [...holders.entries()].sort((a, b) => b[1].count - a[1].count);
  if (list.length === 0) return null;
  return (
    <div className='mt-3 grid gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]'>
      {list.map(([id, h]) => (
        <div
          key={id}
          className='flex items-center gap-2.5 rounded-xl bg-surface-muted px-3 py-2.5'
        >
          <span
            className='grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-navy text-xs font-bold text-white'
            aria-hidden
          >
            {avatarLetters(h.fullName)}
          </span>
          <div className='min-w-0'>
            <b className='block text-[13px] text-default'>{h.fullName}</b>
            <span className='text-[11.5px] text-secondary'>
              {h.count === 1 ? '1 fazë' : `${h.count} faza`} në plan
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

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
  // A roof project: no options, its own six quantities, the permit track.
  const roof = isRoofTemplate(blueprint.templateCode);
  const roofQuantities = (blueprint.quantityLabels ?? []).map((q) => ({
    key: q.key,
    label: q.unit ? `${capital(q.label)} (${q.unit})` : capital(q.label),
  }));
  const planner = (
    <>
      {/* "Afatet e fazave" (U25): the spec's own card, 24px radius, 28px
          padding, its border and shadow; the rest of the page keeps the
          dashboard cards. */}
      <section
        aria-label='Afatet e fazave'
        className='rounded-[24px] border border-pl-hair tr-plan-card bg-surface p-5 sm:p-7'
      >
        <div className='flex flex-wrap items-start justify-between gap-3'>
          <div className='min-w-0'>
            <h3 className='text-[22px] font-bold leading-tight text-default'>
              Afatet e fazave
            </h3>
            <p className='mt-1 text-[14px] text-pl-muted'>
              Fazat mbivendosen:{' '}
              <b className='font-bold text-pl-plan-ink'>konstruksioni</b> prin,{' '}
              {roof ? (
                <>
                  <b className='font-bold text-pl-plan-ink'>kabllot DC</b> dhe{' '}
                  <b className='font-bold text-pl-plan-ink'>panelet</b> ndjekin
                  fushë pas fushe,{' '}
                  <b className='font-bold text-pl-plan-ink'>inverterët</b> ecin
                  paralel.
                </>
              ) : (
                <>
                  <b className='font-bold text-pl-plan-ink'>panelet</b> ndjekin
                  bllok pas blloku,{' '}
                  <b className='font-bold text-pl-plan-ink'>kanalet</b> ecin
                  paralel.
                </>
              )}
            </p>
          </div>
          {capabilities.manage && (
            <Button
              size='xs'
              variant='default'
              leftSection={<IconCalendar size={14} aria-hidden />}
              onClick={() => setEditing(true)}
              className='shrink-0 !border-pl-btn-line !bg-surface !text-default'
            >
              Ndrysho
            </Button>
          )}
        </div>
        <Eyebrow className='mb-2.5 mt-6 !text-[12px] !tracking-[0.08em] !text-pl-done-ink'>
          Para terrenit · pika kontrolli
        </Eyebrow>
        <div
          className={cx(
            'grid grid-cols-2 gap-2',
            roof
              ? 'md:grid-cols-3 xl:grid-cols-6'
              : 'md:grid-cols-4 xl:grid-cols-7',
          )}
        >
          {para.map((phase) => {
            const status = phase.progress.status;
            return (
              <button
                key={phase.code}
                type='button'
                onClick={() => onPick(phase.code)}
                className={cx(
                  'min-w-0 rounded-tile border px-4 py-3.5 text-left xl:px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
                  status === 'kryer'
                    ? 'border-pl-cp-line bg-pl-cp-bg'
                    : status === 'ne_pune'
                      ? 'border-primary/40 bg-primary-soft'
                      : 'border-line bg-surface-muted',
                )}
              >
                <b className='line-clamp-3 block text-xs font-bold leading-tight text-default xl:text-[11.5px]'>
                  {phase.nr}. {phase.shortTitle}
                </b>
                <span
                  className={cx(
                    'mt-1 flex items-center gap-1.5 text-[11.5px]',
                    status === 'kryer'
                      ? 'font-semibold text-pl-cp-ink'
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
        <PhasePlanner
          phases={terren}
          today={detail.today}
          fieldStart={blueprint.fieldStart}
          fieldEnd={blueprint.plannedEnd}
        />
      </section>
    </>
  );
  const options =
    template?.options ??
    Object.keys(blueprint.options).map((key) => ({
      key,
      label: key,
      documentNote: '',
      affects: [] as string[],
    }));

  if (roof) {
    return (
      <div className='flex flex-col gap-4'>
        {planner}

        {detail.permit && (
          <PermitCard
            projectId={detail.project.id}
            permit={detail.permit}
            canEdit={capabilities.manage}
          />
        )}

        <TCard as='section' aria-label='Sasitë e projektit'>
          <TCardHeader
            title={
              <>
                Sasitë e projektit <Tag kind='prop' />
              </>
            }
            sub='Objektivat e progresit në terren. Dalin nga lista e materialeve (faza 5.4); i ndryshon vetëm inxhinieri.'
          />
          <div className='mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]'>
            {roofQuantities.map(({ key, label }) => (
              <QuantityInput
                key={key}
                label={label}
                value={blueprint.quantities[key] ?? 0}
                canEdit={capabilities.manage && !ROOF_FIXED_KEYS.includes(key)}
                onSave={(next) =>
                  setQuantities.mutate({ quantities: { [key]: next } })
                }
              />
            ))}
          </div>
          {detail.roof && <RoofFieldsList roof={detail.roof} />}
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
          <PlanHolders detail={detail} />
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
  }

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

      {planner}

      <TCard as='section' aria-label='Ekipi i projektit'>
        <TCardHeader
          title='Ekipi i projektit'
          sub={
            <>
              Kush raporton, kush mbikëqyr, kush vendos <Tag kind='prop' />
            </>
          }
        />
        <PlanHolders detail={detail} />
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
