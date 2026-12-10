import { Menu, Popover, Skeleton } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useProject } from '@/api/queries';
import {
  WORK_KIND_LABEL,
  type FazaNeedView,
  type FazatPerson,
  type FazatPlan,
  type FazaView,
  type WorkKind,
} from '@/features/terreni/shared/terreni-fazat';
import { terreniProjectPath } from '@/features/terreni/routes';
import { projectPath, ROUTE_PATHS } from '@/routes/paths';
import { formatKw } from '@/utils';
import { Avatar, AddBtn, Btn, Card, Kicker, Pill } from '../components/ui';
import {
  CustomPhaseModal,
  DatesModal,
  NeedModal,
  PersonModal,
  RenameModal,
} from '../components/FazaModals';
import { C, firstName, fromWho, needKindCaps, TONE, FONT } from '../look';
import {
  useConfirmDates,
  useDeleteCustomFaza,
  useFazatPlan,
  useOrderFazat,
  usePatchFaza,
  useQuickAssign,
  useSendPlan,
  useStartPlan,
} from '../queries';
import { fazatTabPath } from '../routes';
import { longDay, shortDay, weekDay } from '../text';

const Chevron = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='2'
    strokeLinecap='round'
    strokeLinejoin='round'
    aria-hidden
  >
    <path d='M6 9l6 6 6-6' />
  </svg>
);

const Dots = () => (
  <svg
    width='18'
    height='18'
    viewBox='0 0 24 24'
    fill='currentColor'
    aria-hidden
  >
    <circle cx='5' cy='12' r='1.8' />
    <circle cx='12' cy='12' r='1.8' />
    <circle cx='19' cy='12' r='1.8' />
  </svg>
);

const Check = ({ size = 12 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='3'
    strokeLinecap='round'
    strokeLinejoin='round'
    aria-hidden
  >
    <path d='M5 12l5 5 9-10' />
  </svg>
);

const field: CSSProperties = {
  height: 46,
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  padding: '0 14px',
  border: `1px solid ${C.border}`,
  borderRadius: 14,
  background: '#FFFFFF',
  color: C.ink,
  fontFamily: 'inherit',
  fontSize: 14.5,
  fontWeight: 600,
  cursor: 'pointer',
  width: '100%',
};

const cell: CSSProperties = {
  height: 40,
  boxSizing: 'border-box',
  padding: '0 10px',
  border: `1px solid ${C.border}`,
  borderRadius: 12,
  background: '#FFFFFF',
  color: C.ink,
  fontFamily: 'inherit',
  fontSize: 13.5,
  fontWeight: 600,
  fontVariantNumeric: 'tabular-nums',
  textAlign: 'left',
  cursor: 'pointer',
};

const Label = ({ children }: { children: ReactNode }) => (
  <span style={{ fontSize: 12.5, fontWeight: 600, color: C.muted }}>
    {children}
  </span>
);

/** A day picked from a calendar in a popover, on any button. */
const DayPop = ({
  value,
  onChange,
  minDate,
  children,
}: {
  value: string | null;
  onChange: (v: string) => void;
  minDate?: string | null;
  children: (open: () => void) => ReactNode;
}) => {
  const [opened, setOpened] = useState(false);
  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      position='bottom-start'
      shadow='md'
      radius={16}
    >
      <Popover.Target>
        <span style={{ display: 'contents' }}>
          {children(() => setOpened((o) => !o))}
        </span>
      </Popover.Target>
      <Popover.Dropdown>
        <DatePicker
          value={value}
          defaultDate={value ?? undefined}
          minDate={minDate ?? undefined}
          onChange={(v) => {
            if (v) {
              onChange(v);
              setOpened(false);
            }
          }}
        />
      </Popover.Dropdown>
    </Popover>
  );
};

/** A list of people to pick one (or none) from. */
const PeopleMenu = ({
  people,
  onPick,
  target,
  allowNone,
}: {
  people: FazatPerson[];
  onPick: (id: number | null) => void;
  target: ReactNode;
  allowNone?: boolean;
}) => (
  <Menu position='bottom-start' shadow='md' radius={14} withinPortal>
    <Menu.Target>{target}</Menu.Target>
    <Menu.Dropdown style={{ maxHeight: 360, overflowY: 'auto' }}>
      {people.map((p) => (
        <Menu.Item
          key={p.id}
          leftSection={<Avatar person={p} size={24} radius={8} font={10} />}
          onClick={() => onPick(p.id)}
        >
          {p.fullName}
        </Menu.Item>
      ))}
      {allowNone && (
        <Menu.Item c='dimmed' onClick={() => onPick(null)}>
          Pa përgjegjës
        </Menu.Item>
      )}
    </Menu.Dropdown>
  </Menu>
);

const KINDS: WorkKind[] = ['projektim', 'terren', 'elektrike', 'logjistike'];

/** The holder of most phases of a kind of work, and those phases. */
const kindHolder = (phases: FazaView[], kind: WorkKind) => {
  const ps = phases.filter(
    (p) => p.workKind === kind && p.status !== 'nuk_aplikohet',
  );
  const count = new Map<number, { person: FazatPerson; n: number }>();
  for (const p of ps) {
    if (!p.responsible) continue;
    const c = count.get(p.responsible.id) ?? { person: p.responsible, n: 0 };
    c.n += 1;
    count.set(p.responsible.id, c);
  }
  const top = [...count.values()].sort((a, b) => b.n - a.n)[0];
  return { ps, person: top?.person ?? null, all: top?.n === ps.length };
};

/** "2 ditë pune para fillimit (11 mar)" or "deri më 12 mar". */
const dueText = (n: FazaNeedView) =>
  n.dueDate
    ? `deri më ${shortDay(n.dueDate)}`
    : `2 ditë pune para fillimit (${shortDay(n.due)})`;

const PhaseRow = ({
  plan,
  p,
  open,
  onToggle,
  onMove,
}: {
  plan: FazatPlan;
  p: FazaView;
  open: boolean;
  onToggle: () => void;
  /** Up (-1) or down (+1) within its section; null where it cannot go. */
  onMove: { up: (() => void) | null; down: (() => void) | null };
}) => {
  const patch = usePatchFaza(plan.projectId);
  const remove = useDeleteCustomFaza(plan.projectId);
  const [renameOpen, setRenameOpen] = useState(false);
  const notStarted = p.phaseStatus !== 'ne_pune' && p.phaseStatus !== 'kryer';
  const [needOpen, setNeedOpen] = useState<FazaNeedView | 'new' | null>(null);
  const [personOpen, setPersonOpen] = useState(false);
  const [datesOpen, setDatesOpen] = useState(false);
  const off = p.status === 'nuk_aplikohet';
  const done = p.phaseStatus === 'kryer';
  const free = !p.responsible && !off && !done;
  const save = (input: Parameters<typeof patch.mutate>[0]['input']) =>
    patch.mutate({ code: p.code, input });
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        padding: '8px 10px',
        borderRadius: 16,
        background: open ? C.soft : 'transparent',
        boxShadow: open ? `inset 0 0 0 2px ${C.primary}` : 'none',
        opacity: off ? 0.6 : 1,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          alignItems: 'center',
        }}
      >
        <span
          style={{
            flex: '0 0 44px',
            fontSize: 13,
            fontWeight: 700,
            color: C.muted,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {p.nr}
        </span>
        <span
          style={{
            flex: '1 1 180px',
            minWidth: 0,
            fontSize: 14.5,
            lineHeight: 1.3,
            fontWeight: 600,
          }}
        >
          {p.title}
          {done && (
            <span style={{ marginLeft: 8 }}>
              <Pill tone='ok' small>
                E kryer
              </Pill>
            </span>
          )}
        </span>
        {off ? (
          <span style={{ flex: '0 0 418px', fontSize: 13.5, color: C.muted }}>
            Nuk është pjesë e këtij projekti
          </span>
        ) : (
          <>
            <PeopleMenu
              people={plan.people}
              allowNone
              onPick={(id) => save({ responsibleUserId: id })}
              target={
                <button
                  type='button'
                  aria-label={`Përgjegjësi i fazës ${p.nr}`}
                  style={{
                    flex: '0 0 138px',
                    width: 138,
                    height: 40,
                    boxSizing: 'border-box',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '0 10px 0 6px',
                    border: `1px solid ${free ? TONE.bad.bg : C.border}`,
                    borderRadius: 12,
                    background: free ? TONE.bad.bg : '#FFFFFF',
                    color: free ? TONE.bad.fg : C.ink,
                    fontFamily: 'inherit',
                    fontSize: 13.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Avatar person={p.responsible} />
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      textAlign: 'left',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {p.responsible
                      ? firstName(p.responsible)
                      : done
                        ? (p.responsibleText ?? '—')
                        : 'Zgjidh…'}
                  </span>
                  <Chevron />
                </button>
              }
            />
            <DayPop
              value={p.planStart}
              onChange={(v) =>
                save({
                  planStart: v,
                  ...(p.planEnd && p.planEnd < v ? { planEnd: v } : {}),
                })
              }
            >
              {(toggle) => (
                <button
                  type='button'
                  aria-label={`Fillimi i fazës ${p.nr}`}
                  onClick={toggle}
                  style={{ ...cell, flex: '0 0 92px', width: 92 }}
                >
                  {shortDay(p.planStart)}
                </button>
              )}
            </DayPop>
            <DayPop
              value={p.planEnd}
              minDate={p.planStart}
              onChange={(v) => save({ planEnd: v })}
            >
              {(toggle) => (
                <button
                  type='button'
                  aria-label={`Afati i fazës ${p.nr}`}
                  onClick={toggle}
                  style={{ ...cell, flex: '0 0 92px', width: 92 }}
                >
                  {shortDay(p.planEnd)}
                </button>
              )}
            </DayPop>
            <button
              type='button'
              aria-expanded={open}
              aria-label={`Nevojat e fazës ${p.nr}`}
              onClick={onToggle}
              style={{
                flex: '0 0 96px',
                width: 96,
                height: 40,
                boxSizing: 'border-box',
                padding: '0 10px',
                border: 0,
                borderRadius: 12,
                background: TONE.info.bg,
                color: TONE.info.fg,
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {p.needs.length === 1 ? '1 nevojë' : `${p.needs.length} nevoja`}
            </button>
          </>
        )}
        <Menu position='bottom-end' shadow='md' radius={14} withinPortal>
          <Menu.Target>
            <button
              type='button'
              aria-label={`Më shumë për fazën ${p.nr}`}
              style={{
                flex: '0 0 32px',
                height: 40,
                border: 0,
                borderRadius: 12,
                background: 'transparent',
                color: C.muted,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Dots />
            </button>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item onClick={onToggle}>
              {open ? 'Mbyll nevojat' : 'Nevojat dhe kur quhet e kryer'}
            </Menu.Item>
            {!off && (
              <>
                <Menu.Item onClick={() => setPersonOpen(true)}>
                  Përgjegjësi dhe ndihmësi
                </Menu.Item>
                <Menu.Item onClick={() => setDatesOpen(true)}>
                  Datat, me fazat që lëvizin
                </Menu.Item>
                <Menu.Item onClick={() => setNeedOpen('new')}>
                  Shto nevojë
                </Menu.Item>
              </>
            )}
            <Menu.Divider />
            <Menu.Item onClick={() => setRenameOpen(true)}>Riemërto</Menu.Item>
            {onMove.up && <Menu.Item onClick={onMove.up}>Lëviz lart</Menu.Item>}
            {onMove.down && (
              <Menu.Item onClick={onMove.down}>Lëviz poshtë</Menu.Item>
            )}
            {notStarted && (
              <Menu.Item onClick={() => save({ applicable: off })}>
                {off ? 'Aktivizo përsëri' : 'Nuk aplikohet në këtë projekt'}
              </Menu.Item>
            )}
            {p.custom && notStarted && (
              <Menu.Item
                c='red'
                onClick={() => {
                  if (window.confirm(`Ta heq fazën «${p.title}»?`)) {
                    remove.mutate(p.code);
                  }
                }}
              >
                Fshi fazën
              </Menu.Item>
            )}
          </Menu.Dropdown>
        </Menu>
      </div>
      {open && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            padding: 16,
            borderRadius: 14,
            background: '#FFFFFF',
            border: `1px solid ${C.line}`,
          }}
        >
          <div style={{ fontSize: 14, fontWeight: 700 }}>
            Çka duhet për ta nisur
          </div>
          {p.needs.length === 0 && (
            <p style={{ margin: 0, fontSize: 13.5, color: C.muted }}>
              Asnjë nevojë ende.
            </p>
          )}
          {p.needs.map((n) => (
            <button
              key={n.id}
              type='button'
              onClick={() => setNeedOpen(n)}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '6px 12px',
                alignItems: 'center',
                padding: '10px 12px',
                borderRadius: 12,
                background: C.soft,
                border: 0,
                fontFamily: 'inherit',
                fontSize: 13.5,
                lineHeight: 1.4,
                color: C.ink,
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  flex: '0 0 96px',
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  color: C.muted,
                }}
              >
                {needKindCaps(n)}
              </span>
              <span style={{ flex: '1 1 200px', minWidth: 0, fontWeight: 600 }}>
                {n.text}
              </span>
              <span style={{ color: n.provider ? C.muted : TONE.bad.fg }}>
                {`${n.provider ? fromWho(n.provider, -1) : 'pa emër'} · ${dueText(n)}`}
              </span>
            </button>
          ))}
          <AddBtn onClick={() => setNeedOpen('new')}>+ Shto nevojë</AddBtn>
          <div style={{ marginTop: 4, fontSize: 14, fontWeight: 700 }}>
            Kur quhet e kryer
          </div>
          <p
            style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: C.ink }}
          >
            {[
              p.results.length ? p.results.join('. ').replace(/\.?$/, '.') : '',
              p.helper ? `Ndihmës: ${firstName(p.helper)}.` : '',
            ]
              .filter(Boolean)
              .join(' ') || '—'}
          </p>
        </div>
      )}
      <NeedModal
        plan={plan}
        phase={p}
        need={needOpen === 'new' ? null : needOpen}
        opened={needOpen !== null}
        onClose={() => setNeedOpen(null)}
      />
      <PersonModal
        plan={plan}
        phase={p}
        opened={personOpen}
        onClose={() => setPersonOpen(false)}
      />
      <DatesModal
        plan={plan}
        phase={p}
        opened={datesOpen}
        onClose={() => setDatesOpen(false)}
      />
      <RenameModal
        plan={plan}
        phase={p}
        opened={renameOpen}
        onClose={() => setRenameOpen(false)}
      />
    </div>
  );
};

/** Projekt i ri › 2 Fazat dhe përgjegjësit (and «Ndrysho planin»). */
const PlanPage = () => {
  const { projectId: raw } = useParams();
  const projectId = Number(raw);
  const navigate = useNavigate();
  const { data: plan, isLoading, isError } = useFazatPlan(projectId);
  const { data: project } = useProject(projectId);
  const startPlan = useStartPlan(projectId);
  const quick = useQuickAssign(projectId);
  const send = useSendPlan(projectId);
  const confirm = useConfirmDates(projectId);
  const [openCode, setOpenCode] = useState<string | null>(null);
  const [addIn, setAddIn] = useState<'para' | 'terren' | null>(null);
  const order = useOrderFazat(projectId);
  /** Swaps a phase with its neighbour in the section. */
  const mover = (rows: FazaView[], i: number, by: -1 | 1) => {
    const other = rows[i + by];
    const me = rows[i];
    if (!plan || !other || !me) return null;
    return () => {
      const codes = plan.phases.map((x) => x.code);
      const a = codes.indexOf(me.code);
      const b = codes.indexOf(other.code);
      codes[a] = other.code;
      codes[b] = me.code;
      order.mutate(codes);
    };
  };
  const [startDay, setStartDay] = useState<string | null>(null);

  const live = useMemo(
    () => plan?.phases.filter((p) => p.status !== 'nuk_aplikohet') ?? [],
    [plan],
  );

  if (isLoading) {
    return <Skeleton height={640} radius={24} />;
  }
  if (isError || !plan) {
    return (
      <Card style={{ fontFamily: FONT }}>
        <p style={{ margin: 0, color: TONE.bad.fg, fontWeight: 600 }}>
          Plani i fazave nuk u hap. Provo sërish pas pak.
        </p>
      </Card>
    );
  }

  const fresh = !plan.planSentAt;
  const named = live.filter((p) => p.responsible).length;
  const free = live.filter((p) => !p.responsible && p.phaseStatus !== 'kryer');
  const starts = live
    .map((p) => p.planStart)
    .filter((d): d is string => !!d)
    .sort();
  const ends = live
    .map((p) => p.planEnd)
    .filter((d): d is string => !!d)
    .sort();
  const first = starts[0] ?? plan.planStart;
  const last = ends[ends.length - 1] ?? null;
  const unconfirmed = live.some(
    (p) => !p.datesConfirmed && p.phaseStatus !== 'kryer',
  );

  // Per person: their phases, their supplies, their dates.
  const byPerson = new Map<
    number,
    {
      person: FazatPerson;
      phases: FazaView[];
      supplies: number;
      from: string;
      to: string;
    }
  >();
  const touch = (person: FazatPerson) => {
    const e = byPerson.get(person.id) ?? {
      person,
      phases: [],
      supplies: 0,
      from: '9999',
      to: '',
    };
    byPerson.set(person.id, e);
    return e;
  };
  for (const p of live) {
    if (p.responsible) {
      const e = touch(p.responsible);
      e.phases.push(p);
      if (p.planStart && p.planStart < e.from) e.from = p.planStart;
      if (p.planEnd && p.planEnd > e.to) e.to = p.planEnd;
    }
    for (const n of p.needs) {
      if (
        !n.provider ||
        (p.responsible && n.provider.id === p.responsible.id)
      ) {
        continue;
      }
      const e = touch(n.provider);
      e.supplies += 1;
      if (n.due && n.due < e.from) e.from = n.due;
      if (n.due && n.due > e.to) e.to = n.due;
    }
  }
  const people = [...byPerson.values()].sort(
    (a, b) => b.phases.length - a.phases.length,
  );

  const subtitle = [
    plan.projectTitle,
    plan.templateName.replace(/^Projekte /, '').toLowerCase(),
    project?.capacityKw ? formatKw(project.capacityKw) : null,
    project?.location,
    project?.client?.name,
  ].filter(Boolean);

  const sections = (['para', 'terren'] as const)
    .map((s) => ({
      key: s,
      label: s === 'para' ? 'PARA TERRENIT' : 'NË TERREN',
      rows: plan.phases.filter((p) => p.section === s),
    }))
    .filter((s) => s.rows.length);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        fontFamily: FONT,
        color: C.ink,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 14,
          alignItems: 'flex-end',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              gap: 8,
              alignItems: 'center',
              fontSize: 13.5,
              color: C.muted,
            }}
          >
            <Link
              to={ROUTE_PATHS.PROJECTS}
              style={{ color: C.link, fontWeight: 600, textDecoration: 'none' }}
            >
              Projektet
            </Link>
            <span aria-hidden>›</span>
            <span>{fresh ? 'Projekt i ri' : plan.projectTitle}</span>
          </div>
          <h1
            style={{
              margin: '6px 0 0',
              fontSize: 30,
              lineHeight: 1.15,
              fontWeight: 700,
              letterSpacing: '-0.02em',
            }}
          >
            {fresh ? 'Projekt i ri' : 'Plani i fazave'}
          </h1>
          <p
            style={{
              margin: '6px 0 0',
              fontSize: 15,
              lineHeight: 1.5,
              color: C.muted,
            }}
          >
            {subtitle.join(' · ')} ·{' '}
            <Link
              to={projectPath(projectId)}
              style={{ color: C.link, fontWeight: 600 }}
            >
              Ndrysho të dhënat
            </Link>
          </p>
        </div>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 4,
            background: '#FFFFFF',
            borderRadius: 22,
            padding: 6,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 14px',
              borderRadius: 16,
              color: C.muted,
              fontSize: 14.5,
              fontWeight: 600,
            }}
          >
            <span
              style={{
                width: 22,
                height: 22,
                borderRadius: 99,
                background: TONE.ok.bg,
                color: TONE.ok.fg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Check />
            </span>
            <span>1 Të dhënat</span>
          </div>
          <div
            aria-current='step'
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 14px',
              borderRadius: 16,
              background: C.primary,
              color: '#FFFFFF',
              fontSize: 14.5,
              fontWeight: 600,
            }}
          >
            <span>2 Fazat dhe përgjegjësit</span>
          </div>
        </div>
      </div>

      {!plan.can.editPlan ? (
        <Card>
          <p style={{ margin: 0, fontSize: 14.5, color: C.muted }}>
            Planin e fazave e bën pronari. Fazat e tua i sheh te skeda{' '}
            <Link
              to={fazatTabPath(projectId)}
              style={{ color: C.link, fontWeight: 600 }}
            >
              Fazat
            </Link>{' '}
            dhe te Sot.
          </p>
        </Card>
      ) : (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 18,
            alignItems: 'flex-start',
          }}
        >
          <div
            style={{
              flex: '999 1 560px',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
            }}
          >
            <Card label='Nga niset plani' style={{ gap: 16 }}>
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: 19,
                    fontWeight: 700,
                    letterSpacing: '-0.01em',
                  }}
                >
                  Nga niset plani
                </h2>
                <p
                  style={{
                    margin: '5px 0 0',
                    fontSize: 13.5,
                    lineHeight: 1.5,
                    color: C.muted,
                  }}
                >
                  {plan.needsTerreniStart
                    ? 'Te projektet në kulm fazat krijohen te Terreni, me të dhënat e kulmit. Pastaj kthehu këtu për emrat, datat dhe nevojat.'
                    : 'Aplikacioni i mbush fazat, emrat dhe datat nga shablloni. Ti ndryshon vetëm çka nuk përputhet me këtë projekt.'}
                </p>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    'repeat(auto-fit, minmax(min(200px, 100%), 1fr))',
                  gap: 12,
                }}
              >
                <div
                  style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
                >
                  <Label>Shablloni i fazave</Label>
                  <div style={{ ...field, cursor: 'default' }}>
                    <span>
                      {plan.templateName}
                      {plan.phases.length
                        ? ` · ${plan.phases.length} faza`
                        : ''}
                    </span>
                  </div>
                </div>
                <div
                  style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
                >
                  <Label>Fillimi i projektit</Label>
                  <DayPop
                    value={startDay ?? plan.planStart}
                    onChange={(v) => {
                      setStartDay(v);
                      if (plan.started) startPlan.mutate(v);
                    }}
                  >
                    {(toggle) => (
                      <button
                        type='button'
                        onClick={toggle}
                        disabled={plan.needsTerreniStart}
                        style={field}
                      >
                        <span>
                          {(startDay ?? plan.planStart)
                            ? `${weekDay(startDay ?? plan.planStart)} ${(startDay ?? plan.planStart ?? '').slice(0, 4)}`
                            : 'Zgjidh datën'}
                        </span>
                        <Chevron />
                      </button>
                    )}
                  </DayPop>
                </div>
                <div
                  style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
                >
                  <Label>Drejtuesi i projektit</Label>
                  <div
                    style={{
                      ...field,
                      justifyContent: 'flex-start',
                      padding: '0 14px 0 8px',
                      cursor: 'default',
                    }}
                  >
                    <Avatar person={plan.lead} size={28} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      {plan.lead?.fullName ?? 'Pa drejtues'}
                    </span>
                  </div>
                </div>
              </div>
              {!plan.started ? (
                plan.needsTerreniStart ? (
                  <Btn
                    kind='pri'
                    style={{ alignSelf: 'flex-start' }}
                    onClick={() => void navigate(terreniProjectPath(projectId))}
                  >
                    Hap te Terreni
                  </Btn>
                ) : (
                  <Btn
                    kind='pri'
                    style={{ alignSelf: 'flex-start' }}
                    disabled={!startDay}
                    loading={startPlan.isPending}
                    onClick={() => startDay && startPlan.mutate(startDay)}
                  >
                    Mbush fazat nga shablloni
                  </Btn>
                )
              ) : (
                <div
                  style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  <Label>Cakto shpejt sipas llojit të punës</Label>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        'repeat(auto-fit, minmax(min(300px, 100%), 1fr))',
                      gap: 10,
                    }}
                  >
                    {KINDS.map((k) => {
                      const h = kindHolder(plan.phases, k);
                      if (!h.ps.length) return null;
                      return (
                        <PeopleMenu
                          key={k}
                          people={plan.people}
                          onPick={(id) =>
                            id && quick.mutate({ workKind: k, userId: id })
                          }
                          target={
                            <button
                              type='button'
                              aria-label={`${WORK_KIND_LABEL[k]}: cakto një person për të gjitha`}
                              style={{
                                boxSizing: 'border-box',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                padding: '10px 12px',
                                border: `1px solid ${C.line}`,
                                borderRadius: 14,
                                background: C.soft,
                                color: C.ink,
                                fontFamily: 'inherit',
                                textAlign: 'left',
                                cursor: 'pointer',
                              }}
                            >
                              <Avatar
                                person={h.person}
                                size={30}
                                radius={10}
                                font={11.5}
                              />
                              <span
                                style={{
                                  flex: 1,
                                  minWidth: 0,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 2,
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: 13.5,
                                    lineHeight: 1.3,
                                    fontWeight: 700,
                                  }}
                                >
                                  {WORK_KIND_LABEL[k]}
                                </span>
                                <span
                                  style={{ fontSize: 12.5, color: C.muted }}
                                >
                                  {`${h.ps.map((p) => p.nr).join(', ')} · ${
                                    h.person
                                      ? `${firstName(h.person)}${h.all ? '' : ' dhe të tjerë'}`
                                      : 'pa emër'
                                  }`}
                                </span>
                              </span>
                              <Chevron />
                            </button>
                          }
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </Card>

            {plan.started && (
              <Card
                label='Fazat e projektit'
                style={{ padding: '22px 12px 14px', gap: 12 }}
              >
                <div
                  style={{
                    padding: '0 10px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 12,
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                    <h2
                      style={{
                        margin: 0,
                        fontSize: 19,
                        fontWeight: 700,
                        letterSpacing: '-0.01em',
                      }}
                    >
                      Fazat: kush, kur dhe çka i duhet
                    </h2>
                    <p
                      style={{
                        margin: '5px 0 0',
                        fontSize: 13.5,
                        lineHeight: 1.5,
                        color: C.muted,
                      }}
                    >
                      Një emër për çdo fazë. Datat pas kontratës janë parashikim
                      nga shablloni dhe konfirmohen kur nënshkruhet kontrata.
                    </p>
                  </div>
                  {unconfirmed && (
                    <button
                      type='button'
                      onClick={() => confirm.mutate()}
                      disabled={confirm.isPending}
                      style={{
                        height: 40,
                        padding: '0 16px',
                        border: `1px solid ${C.border}`,
                        borderRadius: 99,
                        background: '#FFFFFF',
                        color: C.ink,
                        fontFamily: 'inherit',
                        fontSize: 14,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Konfirmo datat
                    </button>
                  )}
                </div>
                <div
                  aria-hidden
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    padding: '0 10px',
                    fontSize: 11.5,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: C.label,
                  }}
                >
                  <span style={{ flex: '0 0 44px' }}>NR</span>
                  <span style={{ flex: '1 1 180px' }}>FAZA</span>
                  <span style={{ flex: '0 0 138px' }}>PËRGJEGJËSI</span>
                  <span style={{ flex: '0 0 92px' }}>FILLIMI</span>
                  <span style={{ flex: '0 0 92px' }}>AFATI</span>
                  <span style={{ flex: '0 0 96px' }}>ÇKA I DUHET</span>
                  <span style={{ flex: '0 0 32px' }} />
                </div>
                {sections.map((s) => (
                  <div
                    key={s.key}
                    style={{ display: 'flex', flexDirection: 'column', gap: 2 }}
                  >
                    <Kicker style={{ padding: '10px 10px 4px' }}>
                      {s.label}
                    </Kicker>
                    {s.rows.map((p, i) => (
                      <PhaseRow
                        key={p.code}
                        plan={plan}
                        p={p}
                        open={openCode === p.code}
                        onToggle={() =>
                          setOpenCode(openCode === p.code ? null : p.code)
                        }
                        onMove={{
                          up: mover(s.rows, i, -1),
                          down: mover(s.rows, i, 1),
                        }}
                      />
                    ))}
                    <div style={{ padding: '6px 10px 4px' }}>
                      <AddBtn onClick={() => setAddIn(s.key)}>
                        + Shto fazë
                      </AddBtn>
                    </div>
                  </div>
                ))}
                {addIn && (
                  <CustomPhaseModal
                    plan={plan}
                    section={addIn}
                    opened
                    onClose={() => setAddIn(null)}
                  />
                )}
              </Card>
            )}
          </div>

          <aside
            aria-label='Përmbledhja e planit'
            style={{
              flex: '1 1 300px',
              maxWidth: 420,
              minWidth: 0,
              boxSizing: 'border-box',
              background: C.navy,
              borderRadius: 24,
              padding: 22,
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
              color: '#FFFFFF',
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: 19,
                  fontWeight: 700,
                  letterSpacing: '-0.01em',
                  color: '#FFFFFF',
                }}
              >
                Përmbledhja
              </h2>
              <p
                style={{
                  margin: '6px 0 0',
                  fontSize: 14,
                  lineHeight: 1.5,
                  color: C.navyText,
                }}
              >
                {plan.started
                  ? `${live.length} faza · ${named} me emër${free.length ? ` · ${free.length} pa përgjegjës` : ''}`
                  : 'Plani nuk është mbushur ende.'}
                {first && last && (
                  <>
                    <br />
                    {`${longDay(first)} → ${longDay(last)}`}
                  </>
                )}
              </p>
            </div>
            {people.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {people.map(({ person, phases, supplies, from, to }) => (
                  <div
                    key={person.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: 12,
                      borderRadius: 16,
                      background: C.navyCard,
                    }}
                  >
                    <Avatar
                      person={person}
                      size={34}
                      radius={11}
                      font={12}
                      invert
                    />
                    <span
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      <span style={{ fontSize: 14.5, fontWeight: 700 }}>
                        {`${firstName(person)} · ${
                          phases.length
                            ? phases.length === 1
                              ? '1 fazë'
                              : `${phases.length} faza`
                            : ''
                        }${phases.length && supplies ? ', ' : ''}${
                          supplies
                            ? supplies === 1
                              ? '1 furnizim'
                              : `${supplies} furnizime`
                            : ''
                        }`}
                      </span>
                      <span style={{ fontSize: 13, color: C.navyText }}>
                        {to ? `${shortDay(from)} → ${shortDay(to)}` : 'pa data'}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            )}
            {plan.warnings.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Kicker color={C.navyText}>Kujdes</Kicker>
                {plan.warnings.map((w, i) => (
                  <div
                    key={i}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      background: TONE[w.tone].bg,
                      color: TONE[w.tone].fg,
                      fontSize: 13.5,
                      lineHeight: 1.45,
                      fontWeight: 600,
                    }}
                  >
                    {w.text}
                  </div>
                ))}
              </div>
            )}
            {fresh ? (
              <>
                <div
                  style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  <Kicker color={C.navyText}>Çka ndodh pasi e krijon</Kicker>
                  {[
                    'Secili merr njoftim me fazat e veta, datat dhe çka i duhet.',
                    'Secili shtyp «E pashë» ose kërkon ndryshim brenda 2 ditëve të punës.',
                    'Fazat dalin te Sot i secilit dhe te skeda Fazat e projektit.',
                  ].map((t, i) => (
                    <div
                      key={t}
                      style={{
                        display: 'flex',
                        gap: 10,
                        fontSize: 13.5,
                        lineHeight: 1.45,
                      }}
                    >
                      <span
                        style={{
                          flexShrink: 0,
                          width: 22,
                          height: 22,
                          borderRadius: 99,
                          background: C.navyCard,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {i + 1}
                      </span>
                      <span>{t}</span>
                    </div>
                  ))}
                </div>
                <div
                  style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  {(() => {
                    const ready = plan.started && free.length === 0;
                    return (
                      <>
                        <button
                          type='button'
                          disabled={!ready || send.isPending}
                          onClick={() =>
                            send.mutate(undefined, {
                              onSuccess: () =>
                                void navigate(fazatTabPath(projectId)),
                            })
                          }
                          style={{
                            minHeight: 48,
                            padding: '8px 16px',
                            border: 0,
                            borderRadius: 99,
                            background: ready ? '#FFFFFF' : C.navyCard,
                            color: ready ? C.navy : C.navyText,
                            fontFamily: 'inherit',
                            fontSize: 14.5,
                            fontWeight: ready ? 700 : 600,
                            cursor: ready ? 'pointer' : 'default',
                            opacity: send.isPending ? 0.7 : 1,
                          }}
                        >
                          Krijo projektin dhe njofto ekipin
                        </button>
                        {!ready && (
                          <p
                            style={{
                              margin: 0,
                              fontSize: 13,
                              lineHeight: 1.45,
                              color: C.navyText,
                              textAlign: 'center',
                            }}
                          >
                            {!plan.started
                              ? 'Hapet kur të mbushen fazat nga shablloni.'
                              : free.length === 1
                                ? `Hapet kur të caktosh edhe fazën ${free[0]?.nr}.`
                                : `Hapet kur të caktosh edhe fazat ${free.map((p) => p.nr).join(', ')}.`}
                          </p>
                        )}
                        <button
                          type='button'
                          onClick={() => void navigate(projectPath(projectId))}
                          style={{
                            minHeight: 48,
                            padding: '8px 16px',
                            border: `1px solid ${C.navyLine}`,
                            borderRadius: 99,
                            background: 'transparent',
                            color: '#FFFFFF',
                            fontFamily: 'inherit',
                            fontSize: 14.5,
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          Ruaje si draft
                        </button>
                      </>
                    );
                  })()}
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <p
                  style={{
                    margin: 0,
                    fontSize: 13.5,
                    lineHeight: 1.5,
                    color: C.navyText,
                  }}
                >
                  {`Ekipi u njoftua më ${shortDay(plan.planSentAt)}. Çdo ndryshim ruhet menjëherë dhe njofton vetëm ata që preken.`}
                </p>
                <button
                  type='button'
                  onClick={() => void navigate(fazatTabPath(projectId))}
                  style={{
                    minHeight: 48,
                    padding: '8px 16px',
                    border: 0,
                    borderRadius: 99,
                    background: '#FFFFFF',
                    color: C.navy,
                    fontFamily: 'inherit',
                    fontSize: 14.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Kthehu te Fazat
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};

export default PlanPage;
