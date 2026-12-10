import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type {
  FazaDecisionItem,
  MyFazaItem,
  MySupplyItem,
} from '@/features/terreni/shared/terreni-fazat';
import { formatDate } from '@/utils';
import {
  C,
  fromWho,
  needChip,
  STATUS_TONE,
  subject,
  TONE,
  type Tone,
} from '../look';
import {
  useFazatAccess,
  useMyFazat,
  usePatchNeed,
  useSeenProject,
  useStartAnyFaza,
} from '../queries';
import { fazatTabPath } from '../routes';
import { lateNeeds, shortDay, statusText, weekDay } from '../text';
import { Kicker, Pill } from './ui';
import SupplyActions from './SupplyActions';

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Two working days after the assignment (Sunday is off). */
const answerBy = (assignedAt: string | null) => {
  if (!assignedAt) return null;
  let t = Date.parse(assignedAt.slice(0, 10));
  for (let n = 0; n < 2;) {
    t += DAY;
    if (new Date(t).getUTCDay() !== 0) n += 1;
  }
  return iso(t);
};

const dayMonth = (d: string | null) =>
  d ? formatDate(d, 'd MMMM').toLowerCase() : '…';

/** A white card of Sot (the mock). */
const SotCard = ({
  proj,
  title,
  chip,
  tone,
  sub,
  pct,
  note,
  button,
  onOpen,
}: {
  proj: string;
  title: string;
  chip: string;
  tone: Tone;
  sub: string;
  pct?: number;
  note?: string;
  button?: ReactNode;
  onOpen: () => void;
}) => (
  <div
    style={{
      background: '#FFFFFF',
      borderRadius: 20,
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
    }}
  >
    <button
      type='button'
      onClick={onOpen}
      style={{
        display: 'flex',
        gap: 10,
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        border: 0,
        padding: 0,
        background: 'none',
        textAlign: 'left',
        fontFamily: 'inherit',
        color: C.ink,
        cursor: 'pointer',
      }}
    >
      <span
        style={{
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        }}
      >
        <span style={{ fontSize: 12.5, lineHeight: 1.35, color: C.muted }}>
          {proj}
        </span>
        <span style={{ fontSize: 16, lineHeight: 1.3, fontWeight: 700 }}>
          {title}
        </span>
      </span>
      <Pill tone={tone} small>
        {chip}
      </Pill>
    </button>
    {pct !== undefined && (
      <div
        aria-hidden
        style={{ height: 8, borderRadius: 99, background: C.line }}
      >
        <div
          style={{
            width: `${Math.max(0, Math.min(100, pct))}%`,
            height: 8,
            borderRadius: 99,
            background: C.primary,
          }}
        />
      </div>
    )}
    <span style={{ fontSize: 13.5, lineHeight: 1.45, color: C.muted }}>
      {sub}
    </span>
    {note && (
      <div
        style={{
          padding: '10px 12px',
          borderRadius: 12,
          background: C.lineBox,
          fontSize: 13.5,
          lineHeight: 1.45,
          color: C.ink,
        }}
      >
        {note}
      </div>
    )}
    {button}
  </div>
);

const PriBtn = ({
  children,
  onClick,
  loading,
}: {
  children: ReactNode;
  onClick: () => void;
  loading?: boolean;
}) => (
  <button
    type='button'
    onClick={onClick}
    disabled={loading}
    style={{
      flex: '1 1 auto',
      minHeight: 46,
      padding: '0 18px',
      border: 0,
      borderRadius: 99,
      background: C.primary,
      color: '#FFFFFF',
      fontFamily: 'inherit',
      fontSize: 14.5,
      fontWeight: 600,
      cursor: 'pointer',
      opacity: loading ? 0.7 : 1,
    }}
  >
    {children}
  </button>
);

interface Section {
  label: string;
  cards: ReactNode[];
}

/**
 * Sot › «Fazat e mia» (the mock): a navy card for each new assignment
 * («Shiko dhe konfirmo» / «Kërko ndryshim»), then my phases by when they
 * run (në punë tani, fillon së shpejti, më vonë) or, for whoever brings
 * the material, the supplies first. The owner sees «Pret nga ti» on top.
 */
const MyFazatCard = () => {
  const navigate = useNavigate();
  const { mine: enabled } = useFazatAccess();
  const { data } = useMyFazat(enabled);
  const seenProject = useSeenProject();
  const startFaza = useStartAnyFaza();
  const patchNeed = usePatchNeed();
  if (!data) return null;
  const { phases, supplies, decisions, today } = data;
  if (!phases.length && !supplies.length && !decisions.length) return null;

  const go = (projectId: number, code?: string) =>
    void navigate(fazatTabPath(projectId, code));
  const soon = iso(Date.parse(today) + 14 * DAY);
  const week = iso(Date.parse(today) + 7 * DAY);

  // New assignments, one navy card per project.
  const fresh = new Map<number, MyFazaItem[]>();
  for (const it of phases.filter((x) => x.isNew)) {
    fresh.set(it.projectId, [...(fresh.get(it.projectId) ?? []), it]);
  }

  const phaseCard = (it: MyFazaItem) => {
    const p = it.phase;
    const ready = p.needs.filter((n) => n.state === 'GATI').length;
    const work = p.phaseStatus === 'ne_pune';
    const late = lateNeeds(p)[0];
    const note = p.request
      ? p.request.kind === 'AFAT'
        ? `Kërkove afat të ri, ${shortDay(p.request.newEnd)}. Pret vendimin e pronarit.`
        : `Kërkove t'ia kalosh fazën ${subject(p.request.newUser)}. Pret vendimin e pronarit.`
      : late
        ? `${late.text} ${fromWho(late.provider, -1)} ${late.expectedDate ? `vjen ${shortDay(late.expectedDate)}` : 'ende nuk ka datë'}, pas datës ${shortDay(late.due)}.${p.status === 'rrezikon' ? ' Nisja e fazës rrezikohet.' : ' Faza mund të nisë me kohë.'}`
        : undefined;
    return (
      <SotCard
        key={`${it.projectId}-${p.code}`}
        proj={it.projectTitle}
        title={`${p.nr} ${p.title}`}
        chip={it.isNew ? 'E re' : statusText(p)}
        tone={it.isNew ? 'info' : STATUS_TONE[p.status]}
        sub={
          work
            ? [p.progressText, `afati ${weekDay(p.planEnd)}`]
                .filter(Boolean)
                .join(' · ')
            : p.status === 'kryer'
              ? `Mbyllur më ${dayMonth(p.actualEnd ?? p.planEnd)}.`
              : `Fillon ${shortDay(p.planStart)} · afati ${shortDay(p.planEnd)}${p.needs.length ? ` · ${ready} nga ${p.needs.length} nevoja gati` : ''}`
        }
        pct={work ? p.pct : undefined}
        note={note}
        onOpen={() => go(it.projectId, p.code)}
        button={
          p.canStart && !work ? (
            <PriBtn
              loading={startFaza.isPending}
              onClick={() =>
                startFaza.mutate({ projectId: it.projectId, code: p.code })
              }
            >
              Nis fazën
            </PriBtn>
          ) : undefined
        }
      />
    );
  };

  const supplyCard = (s: MySupplyItem) => {
    const c = needChip(s.need);
    const act = s.need.state !== 'GATI';
    return (
      <SotCard
        key={`n${s.need.id}`}
        proj={`${s.projectTitle} · për fazën ${s.phaseNr}`}
        title={s.need.text}
        chip={c.label}
        tone={c.tone}
        sub={
          act
            ? `Duhen${s.need.kind === 'MATERIAL' ? ' në objekt' : ''} deri ${weekDay(s.need.due)}. Faza fillon ${shortDay(s.planStart)}.`
            : `Gati${s.need.doneAt ? ` më ${shortDay(s.need.doneAt)}` : ''}.`
        }
        onOpen={() => go(s.projectId, s.phaseCode)}
        button={
          act && (s.need.timing !== 'ne_kohe' || (s.need.due ?? '') <= week) ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <PriBtn
                loading={patchNeed.isPending}
                onClick={() =>
                  patchNeed.mutate({
                    id: s.need.id,
                    input: { state: 'GATI' },
                  })
                }
              >
                {s.need.kind === 'MATERIAL' ? 'U dorëzua në objekt' : 'Gati'}
              </PriBtn>
              <SupplyActions need={s.need} projectId={s.projectId} />
            </div>
          ) : undefined
        }
      />
    );
  };

  const decisionCard = (d: FazaDecisionItem) => {
    const look: Record<FazaDecisionItem['kind'], [string, Tone]> = {
      kerkese: ['Pret vendimin tënd', 'warn'],
      vonese: ['Me vonesë', 'bad'],
      pa_pare: ['Pa përgjigje', 'mute'],
    };
    return (
      <SotCard
        key={`d${d.kind}${d.projectId}${d.phaseCode}`}
        proj={`${d.projectTitle}${d.person ? ` · ${subject(d.person)}` : ''}`}
        title={`${d.phaseNr} ${d.phaseTitle}`}
        chip={look[d.kind][0]}
        tone={look[d.kind][1]}
        sub={d.text}
        onOpen={() => go(d.projectId, d.phaseCode)}
        button={
          <PriBtn onClick={() => go(d.projectId, d.phaseCode)}>
            {d.kind === 'kerkese' ? 'Shiko kërkesën' : 'Hap fazën'}
          </PriBtn>
        }
      />
    );
  };

  const open = phases.filter(
    (x) => !x.isNew && !['kryer', 'nuk_aplikohet'].includes(x.phase.status),
  );
  const sections: Section[] = [];
  if (decisions.length) {
    sections.push({
      label: `Pret nga ti · ${decisions.length}`,
      cards: decisions.map(decisionCard),
    });
  }
  const supplyMode = supplies.length > phases.length;
  const supplySections = () => {
    const act = supplies.filter(
      (s) =>
        s.need.state !== 'GATI' &&
        (s.need.timing !== 'ne_kohe' || (s.need.due ?? '') <= week),
    );
    const rest = supplies.filter((s) => !act.includes(s));
    if (act.length) {
      sections.push({
        label: `Duan veprim këtë javë · ${act.length}`,
        cards: act.map(supplyCard),
      });
    }
    if (rest.length) {
      sections.push({
        label: `Në rrugë dhe në kohë · ${rest.length}`,
        cards: rest.map(supplyCard),
      });
    }
  };
  if (supplyMode) {
    supplySections();
    const own = phases.filter((x) => !x.isNew);
    if (own.length) {
      sections.push({
        label: `Fazat e tua · ${own.length}`,
        cards: own.map(phaseCard),
      });
    }
  } else {
    const now = open.filter((x) => x.phase.phaseStatus === 'ne_pune');
    const next = open.filter(
      (x) =>
        x.phase.phaseStatus !== 'ne_pune' && (x.phase.planStart ?? '9') <= soon,
    );
    const later = open.filter((x) => !now.includes(x) && !next.includes(x));
    if (now.length) {
      sections.push({
        label: `Në punë tani · ${now.length}`,
        cards: now.map(phaseCard),
      });
    }
    if (next.length) {
      sections.push({
        label: `Fillon së shpejti · ${next.length}`,
        cards: next.map(phaseCard),
      });
    }
    if (later.length) {
      sections.push({
        label: `Më vonë · ${later.length}`,
        cards: later.map(phaseCard),
      });
    }
    if (supplies.length) supplySections();
  }

  return (
    <section
      aria-label='Fazat e mia'
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        color: C.ink,
      }}
    >
      <h2
        style={{
          margin: 0,
          fontSize: 19,
          fontWeight: 700,
          letterSpacing: '-0.01em',
        }}
      >
        Fazat e mia
      </h2>
      {fresh.size > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fill, minmax(min(340px, 100%), 1fr))',
            gap: 12,
          }}
        >
          {[...fresh.entries()].map(([projectId, items]) => {
            const sorted = [...items].sort((a, b) =>
              (a.phase.planStart ?? '').localeCompare(b.phase.planStart ?? ''),
            );
            const first = sorted[0]?.phase;
            const last = sorted[sorted.length - 1]?.phase;
            if (!first || !last) return null;
            const by = subject(first.assignedBy) || 'pronari';
            const projSupplies = supplies.filter(
              (s) => s.projectId === projectId,
            ).length;
            const due = answerBy(first.assignedAt);
            return (
              <section
                key={projectId}
                aria-label='Caktim i ri'
                style={{
                  background: C.navy,
                  borderRadius: 22,
                  padding: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  color: '#FFFFFF',
                }}
              >
                <span
                  style={{
                    alignSelf: 'flex-start',
                    fontSize: 12,
                    fontWeight: 700,
                    borderRadius: 99,
                    padding: '3px 9px',
                    background: TONE.info.bg,
                    color: TONE.info.fg,
                  }}
                >
                  {`Caktim i ri nga ${by}`}
                </span>
                <span
                  style={{ fontSize: 17, lineHeight: 1.3, fontWeight: 700 }}
                >
                  {`${items[0]?.projectTitle ?? ''}: ${
                    items.length === 1
                      ? '1 fazë është e jotja'
                      : `${items.length} faza janë të tuat`
                  }${projSupplies ? ` dhe ${projSupplies} ${projSupplies === 1 ? 'furnizim' : 'furnizime'}` : ''}`}
                </span>
                <span
                  style={{ fontSize: 13.5, lineHeight: 1.5, color: C.navyText }}
                >
                  {items.length === 1
                    ? `${first.nr} ${first.title}, ${dayMonth(first.planStart)} → ${dayMonth(first.planEnd)}.`
                    : `Fillon me ${first.nr} ${first.title} më ${dayMonth(first.planStart)} dhe mbaron me ${last.nr} ${last.title} më ${dayMonth(last.planEnd)}.`}
                </span>
                <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                  <button
                    type='button'
                    disabled={seenProject.isPending}
                    onClick={() =>
                      seenProject.mutate(projectId, {
                        onSuccess: () => go(projectId),
                      })
                    }
                    style={{
                      flex: 1,
                      minHeight: 46,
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
                    Shiko dhe konfirmo
                  </button>
                  <button
                    type='button'
                    onClick={() => go(projectId, first.code)}
                    style={{
                      flex: 1,
                      minHeight: 46,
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
                    Kërko ndryshim
                  </button>
                </div>
                {due && (
                  <span
                    style={{
                      fontSize: 12.5,
                      lineHeight: 1.4,
                      color: C.navyText,
                    }}
                  >
                    {`Përgjigju deri ${weekDay(due)}. Pa përgjigje, e sheh ${by}.`}
                  </span>
                )}
              </section>
            );
          })}
        </div>
      )}
      {sections.map((s) => (
        <section
          key={s.label}
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <Kicker style={{ margin: '4px 0 0', padding: '0 4px' }}>
            {s.label}
          </Kicker>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fill, minmax(min(320px, 100%), 1fr))',
              gap: 10,
            }}
          >
            {s.cards}
          </div>
        </section>
      ))}
    </section>
  );
};

export default MyFazatCard;
