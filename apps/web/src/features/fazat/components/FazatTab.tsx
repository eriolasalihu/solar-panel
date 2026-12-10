import { Skeleton } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  type FazaNeedView,
  type FazatPerson,
  type FazatPlan,
  type FazaView,
} from '@/features/terreni/shared/terreni-fazat';
import { terreniProjectPath } from '@/features/terreni/routes';
import { formatDate } from '@/utils';
import {
  BAR,
  C,
  firstName,
  fromWho,
  needChip,
  STATUS_TONE,
  subject,
  TONE,
  type Tone,
  FONT,
} from '../look';
import { useFazatPlan } from '../queries';
import { fazatPlanPath } from '../routes';
import { dateRange, lateNeeds, shortDay, statusText } from '../text';
import FazaPanel from './FazaPanel';
import { Avatar, Btn, Card, FilterPill, Kicker, Pill } from './ui';

type Filter = 'mine' | 'all' | 'risk' | number;

const OFF = ['kryer', 'nuk_aplikohet'];
const RISK = ['rrezikon', 'e_bllokuar', 'me_vonese', 'nevoje_vonon'];

const isMine = (p: FazaView, id: number) =>
  p.responsible?.id === id || p.helper?.id === id;

/** My needs on a phase: what that phase waits for from me. */
const mySupplies = (p: FazaView, id: number) =>
  p.needs.filter((n) => n.provider?.id === id);

export interface RowLine {
  tag: string;
  text: string;
  state: string;
  tone: Tone;
}

/** The light lines under a row: a request, a late need, my supply. */
const linesOf = (
  plan: FazatPlan,
  p: FazaView,
  supplyMode: boolean,
): RowLine[] => {
  const meId = plan.me.id;
  const out: RowLine[] = [];
  const r = p.request;
  if (r) {
    const what =
      r.kind === 'AFAT'
        ? `afat të ri: ${shortDay(r.newEnd)}`
        : `t'ia kalojë fazën ${subject(r.newUser) || 'dikujt'}`;
    if (plan.can.editPlan) {
      out.push({
        tag: 'Kërkesë',
        text: `${subject(r.requestedBy)} kërkon ${what}`,
        state: 'Pret vendimin tënd',
        tone: 'warn',
      });
    } else if (r.requestedBy?.id === meId) {
      out.push({
        tag: 'Kërkesa jote',
        text:
          r.kind === 'AFAT'
            ? `Afat i ri ${shortDay(r.newEnd)} në vend të ${shortDay(r.oldEnd)}`
            : `Ia kalon fazën ${subject(r.newUser)}`,
        state: 'Pret pronarin',
        tone: 'warn',
      });
    }
  }
  if (supplyMode) {
    for (const n of mySupplies(p, meId)) {
      const c = needChip(n);
      out.push({
        tag: 'Nga ti',
        text: `${n.text} · ${n.kind === 'MATERIAL' ? 'në objekt ' : ''}deri më ${shortDay(n.due)}`,
        state: c.label,
        tone: c.tone,
      });
    }
  } else if (!OFF.includes(p.status)) {
    for (const n of lateNeeds(p)) {
      const c = needChip(n);
      out.push({
        tag: 'Vonon',
        text: `${n.text} · ${fromWho(n.provider, meId)} · duhen ${shortDay(n.due)}`,
        state: c.label,
        tone: c.tone,
      });
    }
  }
  return out;
};

/** The worst of my supplies on a phase, as the row's chip. */
const supplyStatus = (needs: FazaNeedView[]): { label: string; tone: Tone } => {
  const open = needs.filter((n) => n.state !== 'GATI');
  if (open.some((n) => n.timing === 'rrezikon')) {
    return { label: 'Vonon', tone: 'bad' };
  }
  const late = open.find((n) => n.timing === 'vonon');
  if (late && late.due && late.expectedDate) {
    const days = Math.round(
      (Date.parse(late.expectedDate) - Date.parse(late.due)) / 86_400_000,
    );
    return {
      label: days === 1 ? '1 ditë vonë' : `${days} ditë vonë`,
      tone: 'warn',
    };
  }
  if (late) return { label: 'Vonon', tone: 'warn' };
  if (open.some((n) => n.state === 'NE_PROCES')) {
    return { label: 'Në rrugë', tone: 'info' };
  }
  if (open.length === 0) return { label: 'Gati', tone: 'ok' };
  return { label: 'Në kohë', tone: 'ok' };
};

const needsCount = (p: FazaView) => {
  if (p.status === 'ne_pune' && p.progressText) return p.progressText;
  if (p.needs.length === 0 || OFF.includes(p.status)) return '';
  const ready = p.needs.filter((n) => n.state === 'GATI').length;
  return `Nevojat ${ready} nga ${p.needs.length}`;
};

interface Span {
  from: number;
  to: number;
  today: number;
}

const pct = (v: number, s: Span) =>
  `${Math.max(0, Math.min(100, ((v - s.from) / (s.to - s.from)) * 100)).toFixed(1)}%`;

const Row = ({
  plan,
  p,
  selected,
  onSelect,
  span,
  lines,
  chip,
  needsText,
}: {
  plan: FazatPlan;
  p: FazaView;
  selected: boolean;
  onSelect: () => void;
  span: Span | null;
  lines: RowLine[];
  chip: { label: string; tone: Tone };
  needsText: string;
}) => {
  const off = p.status === 'nuk_aplikohet';
  const who = off
    ? null
    : p.responsible
      ? p.responsible.id === plan.me.id
        ? `${firstName(p.responsible)} (ti)`
        : firstName(p.responsible)
      : (p.responsibleText ?? 'Pa përgjegjës');
  const dates = off
    ? 'nuk është pjesë e këtij projekti'
    : p.phaseStatus === 'kryer' && p.actualEnd
      ? `${dateRange(p.planStart, p.planEnd)} · u krye ${shortDay(p.actualEnd)}`
      : dateRange(p.planStart, p.planEnd);
  const s = Date.parse(p.planStart ?? '');
  const e = Date.parse(p.planEnd ?? '');
  const hasBar = !!span && !off && !Number.isNaN(s) && !Number.isNaN(e);
  const bar =
    p.phaseStatus === 'kryer'
      ? BAR.done
      : p.phaseStatus === 'ne_pune'
        ? BAR.work
        : BAR.next;
  return (
    <div
      role='button'
      tabIndex={0}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          onSelect();
        }
      }}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        padding: '14px 12px',
        borderRadius: 18,
        color: C.ink,
        background: selected ? C.soft : 'transparent',
        boxShadow: selected ? `inset 0 0 0 2px ${C.primary}` : 'none',
        cursor: 'pointer',
      }}
    >
      <div
        style={{
          display: 'flex',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            minWidth: 0,
            display: 'flex',
            gap: 10,
            alignItems: 'baseline',
          }}
        >
          <span
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: C.muted,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {p.nr}
          </span>
          <span style={{ fontSize: 15.5, lineHeight: 1.3, fontWeight: 700 }}>
            {p.title}
          </span>
        </div>
        <Pill tone={chip.tone}>{chip.label}</Pill>
      </div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px 14px',
          alignItems: 'center',
          fontSize: 13.5,
          color: C.muted,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Avatar person={off ? null : p.responsible} />
          <span
            style={{
              fontWeight: 600,
              color: p.responsible || p.responsibleText ? C.ink : TONE.bad.fg,
            }}
          >
            {who ?? '—'}
          </span>
        </span>
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{dates}</span>
        {needsText && <span>{needsText}</span>}
        {hasBar && span && (
          <span
            aria-hidden
            style={{
              marginLeft: 'auto',
              position: 'relative',
              width: 150,
              height: 8,
              borderRadius: 99,
              background: C.line,
            }}
          >
            <span
              style={{
                position: 'absolute',
                left: pct(s, span),
                width: `max(4px, calc(${pct(e + 86_400_000, span)} - ${pct(s, span)}))`,
                top: 0,
                height: 8,
                borderRadius: 99,
                background: bar,
              }}
            />
            <span
              style={{
                position: 'absolute',
                left: pct(span.today, span),
                top: -4,
                width: 2,
                height: 16,
                borderRadius: 2,
                background: C.ink,
              }}
            />
          </span>
        )}
      </div>
      {lines.map((ln, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px 10px',
            alignItems: 'center',
            padding: '10px 12px',
            borderRadius: 12,
            background: C.lineBox,
            fontSize: 13.5,
            lineHeight: 1.4,
          }}
        >
          <span style={{ fontWeight: 700, color: C.ink }}>{ln.tag}</span>
          <span style={{ flex: '1 1 220px', minWidth: 0, color: C.ink }}>
            {ln.text}
          </span>
          <Pill tone={ln.tone} small>
            {ln.state}
          </Pill>
        </div>
      ))}
    </div>
  );
};

interface Section {
  key: string;
  label: string;
  note: string;
  rows: FazaView[];
}

/** "1 Projektimi, 2 Ofertimi dhe 5 Projektimi i sistemit solar" */
const listNrs = (ps: FazaView[]) =>
  ps.map((p) => `${p.nr} ${p.title}`).join(', ');

const lastEnd = (ps: FazaView[]) =>
  ps
    .map((p) => p.actualEnd ?? p.planEnd ?? '')
    .sort()
    .reverse()[0] ?? null;

/** The plan: the phases by section, filtered, with one opened beside. */
const PlanView = ({ plan }: { plan: FazatPlan }) => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const meId = plan.me.id;
  const owner = plan.can.editPlan;
  const applicable = plan.phases.filter((p) => p.status !== 'nuk_aplikohet');
  const mine = applicable.filter((p) => isMine(p, meId));
  const supplied = applicable.filter((p) => mySupplies(p, meId).length > 0);
  const supplyCount = supplied.reduce(
    (n, p) => n + mySupplies(p, meId).length,
    0,
  );
  // Besi: few phases of their own, many supplies for others' phases.
  const supplyMode = !owner && supplyCount > 0 && supplyCount >= mine.length;
  const hasMine = mine.length > 0 || supplyCount > 0;
  const [filter, setFilter] = useState<Filter>(
    !owner && hasMine ? 'mine' : 'all',
  );

  // The people who hold phases here, most phases first.
  const people = useMemo(() => {
    const m = new Map<number, { person: FazatPerson; n: number }>();
    for (const p of applicable) {
      if (!p.responsible) continue;
      const c = m.get(p.responsible.id) ?? { person: p.responsible, n: 0 };
      c.n += 1;
      m.set(p.responsible.id, c);
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [applicable]);
  const risky = applicable.filter((p) => RISK.includes(p.status));

  const shown =
    filter === 'all'
      ? plan.phases
      : filter === 'risk'
        ? risky
        : filter === 'mine'
          ? plan.phases.filter(
              (p) => isMine(p, meId) || (supplyMode && supplied.includes(p)),
            )
          : plan.phases.filter((p) => p.responsible?.id === filter);

  // The calendar the bars are drawn on: the field phases' dates.
  const span = useMemo<Span | null>(() => {
    const ds = plan.phases
      .filter((p) => p.section === 'terren' && p.status !== 'nuk_aplikohet')
      .flatMap((p) => [p.planStart, p.planEnd])
      .filter((d): d is string => !!d)
      .map((d) => Date.parse(d));
    if (ds.length < 2) return null;
    const from = Math.min(...ds);
    const to = Math.max(...ds) + 86_400_000;
    return to > from ? { from, to, today: Date.parse(plan.today) } : null;
  }, [plan.phases, plan.today]);

  const sections: Section[] = [];
  if (filter === 'mine' && supplyMode) {
    const own = shown.filter((p) => isMine(p, meId));
    if (own.length) {
      sections.push({
        key: 'own',
        label: own.length === 1 ? 'Faza jote' : `Fazat e tua · ${own.length}`,
        note: '',
        rows: own,
      });
    }
    const sup = supplied
      .filter((p) => !isMine(p, meId))
      .sort((a, b) =>
        (mySupplies(a, meId)[0]?.due ?? '').localeCompare(
          mySupplies(b, meId)[0]?.due ?? '',
        ),
      );
    if (sup.length) {
      const n = sup.reduce((k, p) => k + mySupplies(p, meId).length, 0);
      sections.push({
        key: 'sup',
        label: `Furnizimet e tua · ${n} për ${sup.length} ${sup.length === 1 ? 'fazë' : 'faza'}`,
        note: '',
        rows: sup,
      });
    }
  } else {
    for (const sec of ['para', 'terren'] as const) {
      const rows = shown.filter((p) => p.section === sec);
      if (rows.length === 0) continue;
      const name = sec === 'para' ? 'Para terrenit' : 'Në terren';
      const live = rows.filter((p) => p.status !== 'nuk_aplikohet');
      const done = live.filter((p) => p.status === 'kryer');
      const working = live.filter((p) => p.status === 'ne_pune');
      const allDone = live.length > 0 && done.length === live.length;
      if (allDone) {
        // A section all done folds into one sentence.
        const by = new Map<string, FazaView[]>();
        for (const p of done) {
          const k = subject(p.responsible) || 'Pa emër';
          by.set(k, [...(by.get(k) ?? []), p]);
        }
        const note =
          filter === 'mine'
            ? `${listNrs(done)} ${done.length === 1 ? 'u mbyll' : 'u mbyllën'} deri më ${shortDay(lastEnd(done))}.`
            : `${[...by.entries()].map(([k, ps]) => `${k}: ${listNrs(ps)}.`).join(' ')} ${done.length === 1 ? 'U mbyll' : 'Të gjitha u mbyllën'} deri më ${shortDay(lastEnd(done))}.`;
        sections.push({
          key: sec,
          label:
            filter === 'mine'
              ? `${name} · ${done.length} ${done.length === 1 ? 'faza jote, e kryer' : 'fazat e tua, të kryera'}`
              : `${name} · ${done.length} nga ${live.length} të kryera`,
          note,
          rows: [],
        });
      } else {
        const bits =
          filter === 'mine'
            ? [
                `${live.length} ${live.length === 1 ? 'faza jote' : 'fazat e tua'}`,
              ]
            : [
                `${done.length} nga ${live.length} ${done.length === 1 ? 'e kryer' : 'të kryera'}`,
                working.length > 0 && `${working.length} në punë`,
              ];
        sections.push({
          key: sec,
          label: `${name} · ${bits.filter(Boolean).join(', ')}`,
          note: '',
          rows,
        });
      }
    }
  }

  const code = params.get('faza');
  const visible = sections.flatMap((s) => s.rows);
  const selected =
    plan.phases.find((p) => p.code === code) ??
    visible.find((p) => p.request && owner) ??
    visible.find((p) => RISK.includes(p.status)) ??
    visible.find((p) => !OFF.includes(p.status)) ??
    visible[0] ??
    applicable.find((p) => !OFF.includes(p.status)) ??
    null;
  const select = (c: string) => {
    const next = new URLSearchParams(params);
    next.set('faza', c);
    setParams(next, { replace: true });
  };

  // "Edhe 9 faza në këtë projekt: Rroni mban 8, Besi 1."
  const others = applicable.filter((p) => !shown.includes(p));
  const foot =
    filter === 'mine' && others.length > 0
      ? `Edhe ${others.length} ${others.length === 1 ? 'fazë' : 'faza'} në këtë projekt: ${people
          .filter((x) => x.person.id !== meId)
          .map((x) => {
            const n = others.filter(
              (p) => p.responsible?.id === x.person.id,
            ).length;
            return n ? `${subject(x.person)} mban ${n}` : '';
          })
          .filter(Boolean)
          .join(', ')}.`
      : '';

  const today = formatDate(plan.today, 'd MMMM').toLowerCase();
  const sub = owner
    ? `Një emër, dy data dhe nevojat për çdo fazë. Vija e errët në shirit është dita e sotme, ${today}.`
    : supplyMode && filter === 'mine'
      ? 'Faza jote dhe materiali që fazat e të tjerëve presin nga ti, sipas datës kur duhet në objekt.'
      : `Fazat që mban ti, sipas radhës. Vija e errët në shirit është dita e sotme, ${today}.`;

  const filters: { label: string; value: Filter }[] = [
    ...(!owner && hasMine
      ? [
          {
            label: supplyMode ? 'Të miat' : `Të miat ${mine.length}`,
            value: 'mine' as Filter,
          },
        ]
      : []),
    { label: `Të gjitha ${applicable.length}`, value: 'all' },
    ...people
      .filter((x) => owner || x.person.id !== meId)
      .map((x) => ({
        label: `${firstName(x.person)} ${x.n}`,
        value: x.person.id,
      })),
    ...(owner && risky.length > 0
      ? [{ label: `Me rrezik ${risky.length}`, value: 'risk' as Filter }]
      : []),
  ];

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 18,
        alignItems: 'flex-start',
        fontFamily: FONT,
        color: C.ink,
      }}
    >
      <Card
        label='Fazat dhe përgjegjësit'
        style={{ flex: '999 1 520px', padding: '22px 12px 14px', gap: 14 }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            padding: '0 10px',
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
              Fazat dhe përgjegjësit
            </h2>
            <p
              style={{
                margin: '5px 0 0',
                fontSize: 13.5,
                lineHeight: 1.45,
                color: C.muted,
              }}
            >
              {sub}
            </p>
          </div>
          {owner && (
            <button
              type='button'
              onClick={() => void navigate(fazatPlanPath(plan.projectId))}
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
              Ndrysho planin
            </button>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 6,
            padding: '0 10px',
          }}
        >
          {filters.map((f) => (
            <FilterPill
              key={String(f.value)}
              on={filter === f.value}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </FilterPill>
          ))}
        </div>
        {sections.length === 0 && (
          <p
            style={{
              margin: 0,
              padding: '2px 10px 8px',
              fontSize: 13.5,
              color: C.muted,
            }}
          >
            Asnjë fazë këtu.
          </p>
        )}
        {sections.map((s) => (
          <div
            key={s.key}
            style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
          >
            <Kicker style={{ padding: '8px 10px 2px' }}>{s.label}</Kicker>
            {s.note && (
              <p
                style={{
                  margin: 0,
                  padding: '2px 10px 8px',
                  fontSize: 13.5,
                  lineHeight: 1.5,
                  color: C.muted,
                }}
              >
                {s.note}
              </p>
            )}
            {s.rows.map((p) => {
              const supRow = s.key === 'sup';
              return (
                <Row
                  key={p.code}
                  plan={plan}
                  p={p}
                  span={span}
                  selected={selected?.code === p.code}
                  onSelect={() => select(p.code)}
                  lines={linesOf(plan, p, supRow)}
                  chip={
                    supRow
                      ? supplyStatus(mySupplies(p, meId))
                      : { label: statusText(p), tone: STATUS_TONE[p.status] }
                  }
                  needsText={supRow ? '' : needsCount(p)}
                />
              );
            })}
          </div>
        ))}
        {foot && (
          <p
            style={{
              margin: 0,
              padding: '4px 10px 8px',
              fontSize: 13.5,
              lineHeight: 1.5,
              color: C.muted,
            }}
          >
            {foot}{' '}
            <button
              type='button'
              onClick={() => setFilter('all')}
              style={{
                border: 0,
                padding: 0,
                background: 'none',
                color: C.link,
                fontWeight: 600,
                textDecoration: 'underline',
                font: 'inherit',
                cursor: 'pointer',
              }}
            >
              Shfaq të gjitha fazat
            </button>
          </p>
        )}
      </Card>
      {selected && <FazaPanel plan={plan} phase={selected} />}
    </div>
  );
};

/** Projekti › Fazat: the plan of the project's phases (blueprint v1). */
const FazatTab = ({ projectId }: { projectId: number }) => {
  const navigate = useNavigate();
  const { data: plan, isLoading, isError } = useFazatPlan(projectId);
  if (isLoading) return <Skeleton height={480} radius={24} />;
  if (isError || !plan) {
    return (
      <Card label='Fazat dhe përgjegjësit' style={{ fontFamily: FONT, gap: 8 }}>
        <p style={{ margin: 0, color: TONE.bad.fg, fontWeight: 600 }}>
          Plani i fazave nuk u hap. Provo sërish pas pak.
        </p>
      </Card>
    );
  }
  if (plan.started) return <PlanView plan={plan} />;
  return (
    <Card label='Fazat dhe përgjegjësit' style={{ fontFamily: FONT, gap: 14 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
          Fazat dhe përgjegjësit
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
            ? 'Te projektet në kulm fazat krijohen kur niset plani te Terreni, me të dhënat e kulmit. Pastaj këtu caktohet një emër, dy data dhe çka i duhet secilës fazë.'
            : plan.can.editPlan
              ? 'Ky projekt nuk ka ende plan fazash. Aplikacioni i mbush fazat, emrat dhe datat nga shablloni; ti ndryshon vetëm çka nuk përputhet.'
              : 'Plani i fazave nuk është bërë ende. Kur pronari e cakton, fazat e tua dalin këtu dhe te Sot.'}
        </p>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {plan.needsTerreniStart ? (
          <Btn
            kind='pri'
            onClick={() => void navigate(terreniProjectPath(projectId))}
          >
            Hap te Terreni
          </Btn>
        ) : (
          plan.can.editPlan && (
            <Btn
              kind='pri'
              onClick={() => void navigate(fazatPlanPath(projectId))}
            >
              Bëj planin e fazave
            </Btn>
          )
        )}
      </div>
    </Card>
  );
};

export default FazatTab;
