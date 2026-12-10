import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type {
  FazaNeedView,
  FazatPlan,
  FazaView,
} from '@/features/terreni/shared/terreni-fazat';
import { terreniPhasePath } from '@/features/terreni/routes';
import { ROUTE_PATHS } from '@/routes/paths';
import { formatDate } from '@/utils';
import {
  C,
  firstName,
  fromWho,
  needChip,
  needKindCaps,
  ofPerson,
  STATUS_TONE,
  subject,
  TONE,
} from '../look';
import {
  useCloseFaza,
  useDecideRequest,
  usePatchNeed,
  useSeenFaza,
  useStartFaza,
  useWithdrawRequest,
} from '../queries';
import { impactOf, impactSentence, planLastDay } from '../impact';
import { shortDay, statusText, weekDay } from '../text';
import {
  DatesModal,
  NeedModal,
  NewDateModal,
  PersonModal,
  RequestModal,
} from './FazaModals';
import SupplyActions from './SupplyActions';
import { AddBtn, Btn, Card, Kicker, Pill } from './ui';

/** "14 dhjetor" */
const dayMonth = (iso: string | null) =>
  iso ? formatDate(iso, 'd MMMM').toLowerCase() : '…';

/** "23 dhjetorin", "8 korrikun": the day as the object of a verb. */
const dayAcc = (iso: string | null) => {
  const d = dayMonth(iso);
  return /[kgh]$/.test(d) ? `${d}un` : `${d}in`;
};

const lowerFirst = (s: string) =>
  /^[A-ZÇË][a-zçë]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;

interface Call {
  kicker: string;
  color: string;
  text: string;
  sub: string;
  buttons: ReactNode;
}

/** The phase opened beside the list (the mock's aside). */
const FazaPanel = ({ plan, phase }: { plan: FazatPlan; phase: FazaView }) => {
  const navigate = useNavigate();
  const meId = plan.me.id;
  const owner = plan.can.editPlan;
  const responsible = phase.responsible?.id === meId;
  const helper = phase.helper?.id === meId;
  const done = phase.status === 'kryer' || phase.status === 'nuk_aplikohet';
  const mySupplies = phase.needs.filter(
    (n) => n.provider?.id === meId && n.state !== 'GATI',
  );
  const provider = !owner && !responsible && !helper && mySupplies.length > 0;
  const req = phase.request;

  const decide = useDecideRequest();
  const withdraw = useWithdrawRequest();
  const seen = useSeenFaza(plan.projectId);
  const start = useStartFaza(plan.projectId);
  const close = useCloseFaza(plan.projectId);
  const patchNeed = usePatchNeed();

  const [asking, setAsking] = useState<'AFAT' | 'PERSON' | null>(null);
  const [personOpen, setPersonOpen] = useState(false);
  const [datesOpen, setDatesOpen] = useState(false);
  const [needOpen, setNeedOpen] = useState<FazaNeedView | 'new' | null>(null);
  const [lateNeed, setLateNeed] = useState<FazaNeedView | null>(null);

  // The box on top: what this person has to do about this phase now.
  let call: Call | null = null;
  if (owner && req) {
    const impact =
      req.kind === 'AFAT' && req.newEnd
        ? impactOf(plan, phase.code, req.newEnd)
        : [];
    call =
      req.kind === 'AFAT'
        ? {
            kicker: 'Kërkesë për ndryshim afati',
            color: TONE.warn.fg,
            text: `${subject(req.requestedBy)} kërkon afatin ${dayMonth(req.newEnd)} në vend të ${dayAcc(req.oldEnd)}.`,
            sub: `Arsyeja: ${req.reason.replace(/\.$/, '')}. Nëse e miraton, ${lowerFirst(impactSentence(impact, planLastDay(plan)))}`,
            buttons: (
              <>
                <Btn
                  kind='pri'
                  loading={decide.isPending}
                  onClick={() => decide.mutate({ id: req.id, approve: true })}
                >
                  {`Mirato ${dayAcc(req.newEnd)}`}
                </Btn>
                <Btn
                  loading={decide.isPending}
                  onClick={() => decide.mutate({ id: req.id, approve: false })}
                >
                  {`Mbaj ${dayAcc(req.oldEnd)}`}
                </Btn>
              </>
            ),
          }
        : {
            kicker: 'Kërkesë për ndryshim përgjegjësi',
            color: TONE.warn.fg,
            text: `${subject(req.requestedBy)} kërkon t'ia kalojë fazën ${subject(req.newUser)}.`,
            sub: `Arsyeja: ${req.reason.replace(/\.$/, '')}. Nëse e miraton, ${firstName(req.newUser)} merr njoftim me fazën, datat dhe çka i duhet.`,
            buttons: (
              <>
                <Btn
                  kind='pri'
                  loading={decide.isPending}
                  onClick={() => decide.mutate({ id: req.id, approve: true })}
                >
                  {`Ia jep ${subject(req.newUser)}`}
                </Btn>
                <Btn
                  loading={decide.isPending}
                  onClick={() => decide.mutate({ id: req.id, approve: false })}
                >
                  {`Mbetet te ${subject(req.requestedBy)}`}
                </Btn>
              </>
            ),
          };
  } else if (
    (responsible || helper) &&
    !done &&
    plan.planSentAt &&
    phase.assignedAt &&
    !phase.seenAt
  ) {
    call = {
      kicker: 'Caktim i ri',
      color: TONE.info.fg,
      text: `${subject(phase.assignedBy) || 'Pronari'} ta caktoi këtë fazë më ${dayMonth(phase.assignedAt)}: ${dayMonth(phase.planStart)} → ${dayMonth(phase.planEnd)}.`,
      sub: `Shtyp «E pashë» ose kërko ndryshim brenda 2 ditëve të punës. Pa përgjigje, e sheh ${subject(phase.assignedBy) || 'pronari'}.`,
      buttons: (
        <>
          <Btn
            kind='pri'
            loading={seen.isPending}
            onClick={() => seen.mutate(phase.code)}
          >
            E pashë
          </Btn>
          {responsible && (
            <Btn onClick={() => setAsking('AFAT')}>Kërko ndryshim afati</Btn>
          )}
        </>
      ),
    };
  } else if (!owner && req && req.requestedBy?.id === meId) {
    call = {
      kicker: 'Kërkesa jote',
      color: TONE.warn.fg,
      text:
        req.kind === 'AFAT'
          ? `Kërkove afatin ${dayMonth(req.newEnd)} në vend të ${dayAcc(req.oldEnd)}.`
          : `Kërkove t'ia kalosh fazën ${subject(req.newUser)}.`,
      sub: 'Pret vendimin e pronarit. Deri atëherë vlen plani i tanishëm.',
      buttons: (
        <Btn
          loading={withdraw.isPending}
          onClick={() => withdraw.mutate(req.id)}
        >
          Tërhiq kërkesën
        </Btn>
      ),
    };
  }
  const urgent =
    mySupplies.find((x) => x.timing === 'rrezikon') ??
    mySupplies.find((x) => x.timing === 'vonon') ??
    mySupplies[0];
  if (!call && urgent && !done) {
    const n = urgent;
    const tone =
      n.timing === 'rrezikon' ? 'bad' : n.timing === 'vonon' ? 'warn' : 'info';
    call = {
      kicker: 'Hapi yt',
      color: TONE[tone].fg,
      text:
        n.kind === 'MATERIAL'
          ? `Sill ${lowerFirst(n.text)} në objekt deri ${weekDay(n.due)}.`
          : `${n.text}: gati deri ${weekDay(n.due)}.`,
      sub: `Nëse nuk arrin me kohë, faza ${phase.nr} nis me vonesë; ${[subject(phase.responsible), 'pronari'].filter(Boolean).join(' dhe ')} e shohin që tani.${n.expectedDate ? ` Ke dhënë: vjen ${shortDay(n.expectedDate)}.` : ''}`,
      buttons: (
        <>
          <Btn
            kind='pri'
            loading={patchNeed.isPending}
            onClick={() =>
              patchNeed.mutate({ id: n.id, input: { state: 'GATI' } })
            }
          >
            {n.kind === 'MATERIAL' ? 'U dorëzua në objekt' : 'Gati'}
          </Btn>
          {n.state === 'MUNGON' && (
            <Btn
              loading={patchNeed.isPending}
              onClick={() =>
                patchNeed.mutate({ id: n.id, input: { state: 'NE_PROCES' } })
              }
            >
              Po e siguroj
            </Btn>
          )}
          <Btn onClick={() => setLateNeed(n)}>Nuk arrin: jep datë të re</Btn>
          <SupplyActions need={n} projectId={plan.projectId} />
        </>
      ),
    };
  }

  const whose = responsible
    ? 'E JOTJA'
    : phase.responsible
      ? `E ${ofPerson(phase.responsible).toUpperCase()}`
      : 'PA PËRGJEGJËS';

  const facts: [string, string][] = [
    [
      'Përgjegjësi',
      phase.responsible
        ? `${firstName(phase.responsible)}${responsible ? ' (ti)' : ''}`
        : (phase.responsibleText ?? 'Pa përgjegjës'),
    ],
    [
      'Ndihmës',
      phase.helper ? `${firstName(phase.helper)}${helper ? ' (ti)' : ''}` : '—',
    ],
    ['Fillimi', weekDay(phase.planStart)],
    ['Afati', weekDay(phase.planEnd)],
    [
      'Varet nga',
      phase.dependsOn.length
        ? phase.dependsOn.map((d) => `${d.nr} ${d.title}`).join(', ')
        : '—',
    ],
  ];
  if (phase.progressText) facts.push(['Progresi', phase.progressText]);
  if (owner && phase.phaseStatus === 'ne_pune' && phase.forecastDate) {
    facts.push(['Me këtë ritëm', `mbaron ${dayMonth(phase.forecastDate)}`]);
  }
  if (phase.actualEnd) facts.push(['U krye', weekDay(phase.actualEnd)]);

  const canEditNeeds = owner || responsible;
  const canTouch = (n: FazaNeedView) => canEditNeeds || n.provider?.id === meId;

  const assigner = subject(phase.assignedBy);
  const seenSameDay =
    !!phase.seenAt &&
    !!phase.assignedAt &&
    phase.seenAt.slice(0, 10) === phase.assignedAt.slice(0, 10);
  const seenText = !phase.seenAt
    ? 'ende nuk është parë'
    : seenSameDay
      ? 'u pa po atë ditë'
      : `u pa më ${dayMonth(phase.seenAt)}`;
  let foot: string;
  if (owner) {
    foot =
      phase.responsible && phase.assignedAt
        ? `${firstName(phase.responsible)} u caktua më ${dayMonth(phase.assignedAt)}${phase.assignedBy?.id === meId ? ' nga ti' : assigner ? ` nga ${assigner}` : ''}; caktimi ${seenText}. Çdo ndryshim dhe vendim ruhet te Historiku.`
        : 'Afatin dhe përgjegjësin i ndryshon vetëm pronari. Çdo ndryshim ruhet te Historiku.';
  } else if (responsible || helper) {
    const seenPart = !phase.seenAt
      ? 'ende nuk e ke shënuar «E pashë»'
      : seenSameDay
        ? 'ti e pe planin po atë ditë'
        : `ti e pe më ${dayMonth(phase.seenAt)}`;
    foot = `${phase.assignedAt ? `Të caktoi ${assigner || 'pronari'} më ${dayMonth(phase.assignedAt)}; ${seenPart}. ` : ''}Afatin dhe përgjegjësin i ndryshon vetëm pronari, dhe çdo ndryshim ruhet te Historiku.`;
  } else if (provider) {
    foot = `Datën «deri më ${shortDay(urgent?.due ?? null)}» e nxjerr aplikacioni: 2 ditë pune para fillimit të fazës. Fillimin e fazës e ndryshon vetëm pronari.`;
  } else {
    foot = 'Afatin dhe përgjegjësin i ndryshon vetëm pronari.';
  }

  const toTerreni = () =>
    void navigate(terreniPhasePath(plan.projectId, phase.code));

  return (
    <Card
      as='aside'
      label='Detajet e fazës së zgjedhur'
      style={{ flex: '1 1 400px', maxWidth: 520, gap: 20 }}
    >
      <div>
        <Kicker>{`FAZA ${phase.nr} · ${whose}`}</Kicker>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 6,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: 22,
              lineHeight: 1.2,
              fontWeight: 700,
              letterSpacing: '-0.01em',
            }}
          >
            {phase.title}
          </h2>
          <Pill tone={STATUS_TONE[phase.status]}>{statusText(phase)}</Pill>
        </div>
      </div>

      {call && (
        <div
          style={{
            background: C.soft,
            border: `1px solid ${C.line}`,
            borderRadius: 18,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <Kicker color={call.color}>{call.kicker}</Kicker>
          <p
            style={{
              margin: 0,
              fontSize: 15,
              lineHeight: 1.45,
              fontWeight: 600,
            }}
          >
            {call.text}
          </p>
          <p
            style={{
              margin: 0,
              fontSize: 13.5,
              lineHeight: 1.5,
              color: C.muted,
            }}
          >
            {call.sub}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {call.buttons}
          </div>
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '12px 16px',
        }}
      >
        {facts.map(([k, v]) => (
          <div key={k}>
            <div style={{ fontSize: 12.5, color: C.muted }}>{k}</div>
            <div
              style={{
                marginTop: 2,
                fontSize: 14.5,
                lineHeight: 1.35,
                fontWeight: 600,
              }}
            >
              {v}
            </div>
          </div>
        ))}
      </div>

      <div>
        <h3 style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 700 }}>
          Çka duhet për ta nisur
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {phase.needs.length === 0 && (
            <p style={{ margin: 0, fontSize: 13.5, color: C.muted }}>
              Asnjë nevojë e shënuar.
            </p>
          )}
          {phase.needs.map((n) => {
            const mine = n.provider?.id === meId;
            const chip = needChip(n);
            const touch = canTouch(n);
            return (
              <div
                key={n.id}
                role={touch ? 'button' : undefined}
                tabIndex={touch ? 0 : undefined}
                onClick={touch ? () => setNeedOpen(n) : undefined}
                onKeyDown={
                  touch
                    ? (e) => {
                        if (e.key === 'Enter') setNeedOpen(n);
                      }
                    : undefined
                }
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px 12px',
                  alignItems: 'flex-start',
                  padding: 12,
                  borderRadius: 14,
                  background: C.soft,
                  boxShadow: mine ? `inset 0 0 0 2px ${C.primary}` : 'none',
                  cursor: touch ? 'pointer' : 'default',
                }}
              >
                <div
                  style={{
                    flex: '1 1 200px',
                    minWidth: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: C.muted,
                    }}
                  >
                    {needKindCaps(n)}
                    {mine ? ' · NGA TI' : ''}
                  </span>
                  <span
                    style={{
                      fontSize: 14.5,
                      lineHeight: 1.35,
                      fontWeight: 600,
                    }}
                  >
                    {n.text}
                  </span>
                  <span
                    style={{ fontSize: 13, lineHeight: 1.4, color: C.muted }}
                  >
                    {[
                      !mine && fromWho(n.provider, meId),
                      n.source && n.source.number,
                      n.due &&
                        `${n.kind === 'MATERIAL' ? 'në objekt ' : ''}deri më ${shortDay(n.due)}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
                <Pill tone={chip.tone}>{chip.label}</Pill>
              </div>
            );
          })}
          {canEditNeeds && !done && (
            <AddBtn onClick={() => setNeedOpen('new')}>+ Shto nevojë</AddBtn>
          )}
        </div>
      </div>

      {phase.results.length > 0 && (
        <div>
          <h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 700 }}>
            Kur quhet e kryer
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {phase.results.map((t) => (
              <div
                key={t}
                style={{
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                  fontSize: 14,
                  lineHeight: 1.45,
                }}
              >
                <span
                  aria-hidden
                  style={{
                    flexShrink: 0,
                    marginTop: 7,
                    width: 6,
                    height: 6,
                    borderRadius: 99,
                    background: C.primary,
                  }}
                />
                <span>{t}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {owner ? (
          <>
            <Btn onClick={() => setPersonOpen(true)}>Ndrysho përgjegjësin</Btn>
            <Btn onClick={() => setDatesOpen(true)}>Ndrysho afatet</Btn>
            {phase.custom ? (
              phase.phaseStatus === 'ne_pune' && (
                <Btn
                  kind='pri'
                  loading={close.isPending}
                  onClick={() => close.mutate(phase.code)}
                >
                  Mbyll fazën
                </Btn>
              )
            ) : (
              <Btn onClick={toTerreni}>Hap te Terreni</Btn>
            )}
          </>
        ) : responsible && !done ? (
          <>
            {phase.phaseStatus === 'ne_pune' && phase.custom ? (
              <Btn
                kind='pri'
                loading={close.isPending}
                onClick={() => close.mutate(phase.code)}
              >
                Mbyll fazën
              </Btn>
            ) : phase.phaseStatus === 'ne_pune' ? (
              <Btn kind='pri' onClick={toTerreni}>
                Raporto te Terreni
              </Btn>
            ) : phase.canStart ? (
              <Btn
                kind='pri'
                loading={start.isPending}
                onClick={() => start.mutate(phase.code)}
              >
                Nis fazën
              </Btn>
            ) : (
              <Btn kind='off' disabled>
                {`Nis fazën · hapet më ${shortDay(phase.planStart)}`}
              </Btn>
            )}
            <Btn disabled={!!req} onClick={() => setAsking('AFAT')}>
              Kërko ndryshim afati
            </Btn>
            <Btn disabled={!!req} onClick={() => setAsking('PERSON')}>
              Ia kaloj dikujt
            </Btn>
          </>
        ) : provider ? (
          <>
            <Btn onClick={() => void navigate(ROUTE_PATHS.STOCK)}>
              Hap te Stoku
            </Btn>
            {!phase.custom && <Btn onClick={toTerreni}>Hap te Terreni</Btn>}
          </>
        ) : (
          !phase.custom && <Btn onClick={toTerreni}>Hap te Terreni</Btn>
        )}
      </div>
      <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: C.muted }}>
        {foot}
      </p>

      <RequestModal
        plan={plan}
        phase={phase}
        kind={asking}
        onClose={() => setAsking(null)}
      />
      {owner && (
        <>
          <PersonModal
            plan={plan}
            phase={phase}
            opened={personOpen}
            onClose={() => setPersonOpen(false)}
          />
          <DatesModal
            plan={plan}
            phase={phase}
            opened={datesOpen}
            onClose={() => setDatesOpen(false)}
          />
        </>
      )}
      <NeedModal
        plan={plan}
        phase={phase}
        need={needOpen === 'new' ? null : needOpen}
        opened={needOpen !== null}
        onClose={() => setNeedOpen(null)}
      />
      <NewDateModal
        need={lateNeed}
        opened={lateNeed !== null}
        onClose={() => setLateNeed(null)}
      />
    </Card>
  );
};

export default FazaPanel;
