import { useSearchParams } from 'react-router-dom';
import type {
  FazatPerson,
  FazatPlan,
  FazaView,
} from '@/features/terreni/shared/terreni-fazat';
import {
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
import { useFazatAccess, useFazatPlan } from '../queries';
import { lateNeeds, shortDay, statusText, weekDay } from '../text';
import { Avatar } from './ui';

interface StripCard {
  key: string;
  code: string;
  tag: string;
  tone: Tone;
  title: string;
  sub: string;
}

const OPEN = (p: FazaView) =>
  p.status !== 'kryer' && p.status !== 'nuk_aplikohet';
const RANK: Record<Tone, number> = { bad: 0, warn: 1, info: 2, ok: 3, mute: 4 };

/** "3 të kryera, 2 në punë dhe 3 që vijnë" */
const tally = (ps: FazaView[]) => {
  const done = ps.filter((p) => p.status === 'kryer').length;
  const work = ps.filter(
    (p) => p.phaseStatus === 'ne_pune' && p.status !== 'kryer',
  ).length;
  const next = ps.length - done - work;
  const parts = [
    done && `${done} ${done === 1 ? 'e kryer' : 'të kryera'}`,
    work && `${work} në punë`,
    next && `${next} që ${next === 1 ? 'vjen' : 'vijnë'}`,
  ].filter(Boolean) as string[];
  return parts.length > 1
    ? `${parts.slice(0, -1).join(', ')} dhe ${parts[parts.length - 1]}`
    : (parts[0] ?? '');
};

const phaseSub = (p: FazaView, meId: number) => {
  if (p.phaseStatus === 'ne_pune') {
    return [p.progressText, `afati ${shortDay(p.planEnd)}`]
      .filter(Boolean)
      .join(' · ');
  }
  const late = lateNeeds(p)[0];
  if (late) {
    return `fillon ${shortDay(p.planStart)} · ${late.text} ${fromWho(late.provider, meId)}`;
  }
  return `fillon ${p.status === 'gati' ? weekDay(p.planStart) : shortDay(p.planStart)}`;
};

/** Mine: the phases I hold and what others' phases wait for from me. */
const mineCards = (plan: FazatPlan) => {
  const meId = plan.me.id;
  const live = plan.phases.filter((p) => p.status !== 'nuk_aplikohet');
  const mine = live.filter(
    (p) => p.responsible?.id === meId || p.helper?.id === meId,
  );
  const supplies = live
    .filter(OPEN)
    .flatMap((p) =>
      p.needs.filter((n) => n.provider?.id === meId).map((n) => ({ p, n })),
    );
  const openSupplies = supplies.filter(({ n }) => n.state !== 'GATI');
  const late = openSupplies.filter(
    ({ n }) => n.timing === 'vonon' || n.timing === 'rrezikon',
  );

  const supplyCards: StripCard[] = openSupplies
    .map(({ p, n }) => {
      const c = needChip(n);
      return {
        key: `n${n.id}`,
        code: p.code,
        tag: c.label,
        tone: c.tone,
        title: n.text,
        sub: `për ${p.nr} · duhen ${shortDay(n.due)}`,
      };
    })
    .sort((a, b) => RANK[a.tone] - RANK[b.tone]);
  const phaseCards: StripCard[] = mine
    .filter(OPEN)
    .sort((a, b) => (a.planStart ?? '').localeCompare(b.planStart ?? ''))
    .map((p) => ({
      key: p.code,
      code: p.code,
      tag: statusText(p),
      tone: STATUS_TONE[p.status],
      title: `${p.nr} ${p.title}`,
      sub: phaseSub(p, meId),
    }));

  const supplyFirst = supplies.length > mine.length;
  const cards = supplyFirst
    ? [...supplyCards, ...phaseCards]
    : [...phaseCards, ...supplyCards];
  // A done phase of mine fills the last place (the mock: "E kryer").
  if (cards.length < 4) {
    for (const p of mine.filter((x) => x.status === 'kryer').slice(-1)) {
      cards.push({
        key: p.code,
        code: p.code,
        tag: 'E kryer',
        tone: 'ok',
        title: `${p.nr} ${p.title}`,
        sub: `faza jote · mbyllur ${shortDay(p.actualEnd ?? p.planEnd)}`,
      });
    }
  }

  let text = '';
  if (supplyFirst) {
    const ph = mine.length === 1 ? '1 fazë' : `${mine.length} faza`;
    text = `Ti mban ${mine.length ? `${ph} dhe ` : ''}${supplies.length} ${supplies.length === 1 ? 'furnizim' : 'furnizime'} për fazat e të tjerëve.${
      late.length
        ? ` ${late.length === 1 ? 'Një furnizim vonon dhe do' : `${late.length} furnizime vonojnë dhe duan`} veprim.`
        : ''
    }`;
  } else if (mine.length) {
    text = `Ti mban ${mine.length} nga ${live.length} fazat: ${tally(mine)}. Secila ka datat e veta dhe çka i duhet për të nisur.${
      openSupplies.length
        ? ` ${openSupplies.length === 1 ? 'Një furnizim pret' : `${openSupplies.length} furnizime presin`} nga ti.`
        : ''
    }`;
  }
  return { cards, text, holds: mine.length + supplies.length > 0 };
};

/** The owner: who holds what, and what waits for my decision. */
const ownerCards = (plan: FazatPlan) => {
  const live = plan.phases.filter((p) => p.status !== 'nuk_aplikohet');
  const cards: StripCard[] = [];
  const requests = live.filter((p) => p.request);
  for (const p of requests) {
    const r = p.request!;
    cards.push({
      key: `r${r.id}`,
      code: p.code,
      tag: 'Pret vendimin tënd',
      tone: 'warn',
      title:
        r.kind === 'AFAT'
          ? `Afat i ri për fazën ${p.nr}`
          : `Përgjegjës i ri për fazën ${p.nr}`,
      sub:
        r.kind === 'AFAT'
          ? `${subject(r.requestedBy)} kërkon ${shortDay(r.newEnd)} në vend të ${shortDay(r.oldEnd)}`
          : `${subject(r.requestedBy)} ia kalon ${subject(r.newUser)}`,
    });
  }
  const unassigned = live.filter((p) => !p.responsible && OPEN(p));
  const firstFree = unassigned[0];
  if (firstFree) {
    cards.push({
      key: 'pa',
      code: firstFree.code,
      tag: 'Pa përgjegjës',
      tone: 'bad',
      title:
        unassigned.length === 1
          ? `${firstFree.nr} ${firstFree.title}`
          : `${unassigned.length} faza pa emër`,
      sub: unassigned.map((p) => p.nr).join(', '),
    });
  }
  const people = new Map<number, { person: FazatPerson; ps: FazaView[] }>();
  for (const p of live) {
    if (!p.responsible) continue;
    const e = people.get(p.responsible.id) ?? {
      person: p.responsible,
      ps: [],
    };
    e.ps.push(p);
    people.set(p.responsible.id, e);
  }
  // Late supplies, by who brings them.
  const lateBy = new Map<number, string[]>();
  for (const p of live.filter(OPEN)) {
    for (const n of lateNeeds(p)) {
      if (!n.provider) continue;
      lateBy.set(n.provider.id, [...(lateBy.get(n.provider.id) ?? []), n.text]);
    }
  }
  const personCards: StripCard[] = [...people.values()].map(
    ({ person, ps }) => {
      const risk = ps.filter((p) =>
        ['rrezikon', 'e_bllokuar', 'me_vonese'].includes(p.status),
      );
      const work = ps.filter(
        (p) => p.phaseStatus === 'ne_pune' && p.status !== 'kryer',
      );
      const late = lateBy.get(person.id) ?? [];
      const done = ps.filter((p) => p.status === 'kryer').length;
      const next = ps.length - done - work.length;
      const [tag, tone]: [string, Tone] = risk.length
        ? [`${risk.length} me rrezik`, 'bad']
        : late.length
          ? [late.length === 1 ? '1 vonon' : `${late.length} vonojnë`, 'bad']
          : work.length
            ? [`${work.length} në punë`, 'info']
            : next
              ? [`${next} që vijnë`, 'mute']
              : ['Të kryera', 'ok'];
      const counts = [
        done && `${done} ${done === 1 ? 'e kryer' : 'të kryera'}`,
        next && `${next} që ${next === 1 ? 'vjen' : 'vijnë'}`,
      ]
        .filter(Boolean)
        .join(' · ');
      return {
        key: `p${person.id}`,
        code: (risk[0] ?? work[0] ?? ps.find(OPEN) ?? ps[0])?.code ?? '',
        tag,
        tone,
        title: `${firstName(person)} · ${ps.length === 1 ? '1 fazë' : `${ps.length} faza`}`,
        sub:
          late.length && !risk.length
            ? late.slice(0, 2).join(' dhe ')
            : counts || 'të gjitha të kryera',
      };
    },
  );
  cards.push(...personCards.sort((a, b) => RANK[a.tone] - RANK[b.tone]));
  const pending = requests.length
    ? ` ${requests.length === 1 ? 'Një kërkesë pret' : `${requests.length} kërkesa presin`} vendimin tënd.`
    : '';
  const text = `${live.length} faza${unassigned.length ? `, ${unassigned.length} pa emër` : ', secila me një emër'}: ${tally(live)}.${pending}${
    plan.planSentAt ? '' : ' Ekipi nuk është njoftuar ende për planin.'
  }`;
  return { cards, text };
};

/**
 * Above the project's tabs, navy (the mock): "Përgjegjësitë e tua në këtë
 * projekt" for whoever holds a phase or a supply here, "Kush çka mban në
 * këtë projekt" for the owner. Nothing for the others.
 */
const ResponsibilityStrip = ({ projectId }: { projectId: number }) => {
  const { project: enabled } = useFazatAccess(projectId);
  const { data: plan } = useFazatPlan(projectId, enabled);
  const [params, setParams] = useSearchParams();
  if (!plan?.started) return null;
  let title: string;
  let text: string;
  let cards: StripCard[];
  if (plan.can.editPlan) {
    title = 'Kush çka mban në këtë projekt';
    ({ cards, text } = ownerCards(plan));
  } else {
    if (!plan.planSentAt) return null;
    const m = mineCards(plan);
    if (!m.holds) return null;
    title = 'Përgjegjësitë e tua në këtë projekt';
    ({ cards, text } = m);
  }
  const open = (code: string) => {
    const next = new URLSearchParams(params);
    next.set('tab', 'fazat');
    next.set('faza', code);
    setParams(next);
  };
  return (
    <section
      aria-label={title}
      style={{
        background: C.navy,
        borderRadius: 24,
        padding: 20,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 18,
        alignItems: 'stretch',
        color: '#FFFFFF',
        fontFamily: FONT,
      }}
    >
      <div
        style={{
          flex: '1 1 240px',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          justifyContent: 'center',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Avatar person={plan.me} size={40} radius={13} font={14} invert />
          <h2
            style={{
              margin: 0,
              fontSize: 18,
              lineHeight: 1.25,
              fontWeight: 700,
              letterSpacing: '-0.01em',
              color: '#FFFFFF',
            }}
          >
            {title}
          </h2>
        </div>
        <p
          style={{
            margin: 0,
            fontSize: 14,
            lineHeight: 1.5,
            color: C.navyText,
          }}
        >
          {text}
        </p>
      </div>
      {cards.length > 0 && (
        <div
          style={{
            flex: '999 1 560px',
            minWidth: 0,
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(180px, 100%), 1fr))',
            gap: 10,
          }}
        >
          {cards.slice(0, 4).map((c) => (
            <button
              key={c.key}
              type='button'
              onClick={() => open(c.code)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                padding: 14,
                borderRadius: 16,
                background: C.navyCard,
                color: '#FFFFFF',
                border: 0,
                textAlign: 'left',
                fontFamily: 'inherit',
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  alignSelf: 'flex-start',
                  fontSize: 12,
                  fontWeight: 700,
                  borderRadius: 99,
                  padding: '3px 9px',
                  background: TONE[c.tone].bg,
                  color: TONE[c.tone].fg,
                }}
              >
                {c.tag}
              </span>
              <span
                style={{ fontSize: 14.5, lineHeight: 1.3, fontWeight: 700 }}
              >
                {c.title}
              </span>
              <span
                style={{ fontSize: 13, lineHeight: 1.4, color: C.navyText }}
              >
                {c.sub}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

export default ResponsibilityStrip;
