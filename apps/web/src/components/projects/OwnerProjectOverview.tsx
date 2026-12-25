import './OwnerProjectOverview.css';
import { Button, Modal, Text } from '@mantine/core';
import {
  IconCalendarEvent,
  IconCash,
  IconChartPie,
  IconClock,
  IconCpu,
  IconFolder,
  IconGavel,
  IconHistory,
  IconPackages,
  IconPlus,
  IconTool,
  IconTruckDelivery,
  IconUsers,
  type Icon,
} from '@tabler/icons-react';
import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { GRID_CONNECTION_LABELS, STOCK_UNIT_LABELS } from '@/config';
import { useDecideRequest } from '@/features/fazat/queries';
import type {
  FazaRequestView,
  FazaView,
  FazatPlan,
} from '@/features/terreni/shared/terreni-fazat';
import { terreniProjectPath } from '@/features/terreni/routes';
import type { ProjectTransport } from '@/features/transporti/api/transporti';
import type {
  IProjectDetail,
  IProjectFile,
  IProjectFinance,
  IProjectHistoryEntry,
} from '@/interfaces';
import { formatDate } from '@/utils';
import { formatAl, stageName } from './ownerCardData';
import {
  attentionItems,
  checklistWorkSteps,
  euroFromCents,
  fileGroups,
  firstOpenStep,
  initials,
  issueSummary,
  materialSummary,
  mergeTeam,
  moneySummary,
  nearDayWord,
  nextSevenDays,
  parseMeasure,
  planWorkSteps,
  recentHistory,
  storedFiles,
  technicalRows,
  transportSummary,
  tripOpen,
  type WorkStep,
} from './ownerOverviewData';
import type { OwnerSection } from './ownerView';

/** A supporting source: not allowed/on, loading, loaded or failed. */
export type Feed<T> =
  | { state: 'off' }
  | { state: 'pending' }
  | { state: 'failed' }
  | { state: 'ok'; data: T };

export interface OwnerOverviewProps {
  project: IProjectDetail;
  plan: Feed<FazatPlan>;
  transport: Feed<ProjectTransport>;
  finance: Feed<IProjectFinance>;
  files: Feed<IProjectFile[]>;
  history: Feed<IProjectHistoryEntry[]>;
  /** Opens a detail view (the strip's sections and the cards' full screens). */
  onOpen: (section: OwnerSection) => void;
  /** Whether a view is offered for the project's current stage. */
  canOpen: (section: OwnerSection) => boolean;
  /** «+ Shto problem», when allowed. */
  onAddIssue: (() => void) | null;
  now: Date;
}

const UNAVAILABLE = 'Kjo pjesë nuk është e disponueshme për këtë fazë.';

const dayText = (date: string, now: Date) =>
  nearDayWord(date, now) ?? formatDate(date, 'EEEE, d MMM');

// ---------- Building blocks ----------

const Panel = ({
  className,
  icon: PanelIcon,
  title,
  onTitle,
  tag,
  children,
  label,
}: {
  className: string;
  icon: Icon;
  title: string;
  onTitle?: () => void;
  tag?: ReactNode;
  children: ReactNode;
  label?: string;
}) => {
  const inner = (
    <>
      <span className='ovo-ico' aria-hidden>
        <PanelIcon size={18} />
      </span>
      <span>{title}</span>
    </>
  );
  return (
    <section className={`ovo-panel ${className}`} aria-label={label ?? title}>
      <div className='ovo-head'>
        {onTitle ? (
          <h3 style={{ margin: 0, minWidth: 0 }}>
            <button type='button' className='ovo-title' onClick={onTitle}>
              {inner}
            </button>
          </h3>
        ) : (
          <h3 className='ovo-title'>{inner}</h3>
        )}
        {tag}
      </div>
      {children}
    </section>
  );
};

const Tag = ({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warning' | 'success' | 'danger';
  children: ReactNode;
}) => <span className={`ovo-tag ovo-tag--${tone}`}>{children}</span>;

const NextStep = ({ children }: { children: ReactNode }) => (
  <div className='ovo-next'>
    <b>Hapi i radhës</b>
    {children}
  </div>
);

const Foot = ({
  who,
  role,
  when,
}: {
  who: string | null;
  role?: string | null;
  when?: string | null;
}) =>
  who || when ? (
    <div className='ovo-foot'>
      {who ? (
        <span className='ovo-who'>
          <span className='ovo-av' aria-hidden>
            {initials(who)}
          </span>
          <span>
            <b>{who}</b>
            {role ? ` · ${role}` : ''}
          </span>
        </span>
      ) : (
        <span />
      )}
      {when && (
        <span className='ovo-when'>
          <IconClock size={13} aria-hidden />
          {when}
        </span>
      )}
    </div>
  ) : null;

const FeedNote = ({ feed }: { feed: Feed<unknown> }) =>
  feed.state === 'pending' ? (
    <p className='ovo-muted'>Po ngarkohen të dhënat e projektit…</p>
  ) : feed.state === 'failed' ? (
    <p className='ovo-muted'>Të dhënat nuk u ngarkuan.</p>
  ) : feed.state === 'off' ? (
    <p className='ovo-muted'>{UNAVAILABLE}</p>
  ) : null;

/** A label / value row of a two-column list. */
const Row = ({ label, value }: { label: string; value: string }) => (
  <div style={{ display: 'contents' }}>
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
);

/** Shows `first` items, then «Shiko edhe {n}». */
function useReveal<T>(items: T[], first: number) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, first);
  const more =
    !all && items.length > first ? (
      <button type='button' className='ovo-more' onClick={() => setAll(true)}>
        Shiko edhe {items.length - first}
      </button>
    ) : null;
  return { shown, more };
}

// ---------- 1. Work ----------

const WorkPanel = ({
  project,
  plan,
  onOpen,
  canOpen,
}: Pick<OwnerOverviewProps, 'project' | 'plan' | 'onOpen' | 'canOpen'>) => {
  const started = plan.state === 'ok' && plan.data.started ? plan.data : null;
  const field = started
    ? started.phases.filter((p) => p.section === 'terren')
    : [];
  const planData = started && field.length > 0 ? started : null;
  const fromPlan = planData !== null;
  const steps: WorkStep[] = planData
    ? planWorkSteps(planData)
    : checklistWorkSteps(project.checklist[project.stage] ?? []);
  const open = firstOpenStep(steps);
  const openPhase: FazaView | null =
    fromPlan && open >= 0 ? (field[open] ?? null) : null;
  const measure = parseMeasure(open >= 0 ? (steps[open]?.note ?? null) : null);
  const doneCount = steps.filter((s) => s.done).length;
  const title = planData
    ? planData.templateCode.startsWith('kulm')
      ? 'Puna në kulm, hap pas hapi'
      : 'Puna në terren, hap pas hapi'
    : `${stageName(project.stage)}, hap pas hapi`;

  return (
    <Panel
      className='ovo-work'
      icon={IconChartPie}
      title={title}
      onTitle={fromPlan && canOpen('fazat') ? () => onOpen('fazat') : undefined}
      tag={
        openPhase?.status === 'me_vonese' ? (
          <Tag tone='danger'>Me vonesë</Tag>
        ) : openPhase?.status === 'rrezikon' ? (
          <Tag tone='warning'>Rrezikon afatin</Tag>
        ) : undefined
      }
    >
      {steps.length === 0 ? (
        <p className='ovo-muted'>Nuk ka hapa të regjistruar për këtë fazë.</p>
      ) : (
        <>
          <div className='ovo-key'>
            {measure ? (
              <>
                <b>{formatAl(measure.done)}</b>
                <span>
                  nga {formatAl(measure.total)} {measure.unit}
                </span>
              </>
            ) : (
              <>
                <b>{doneCount}</b>
                <span>nga {steps.length} hapa të kryer</span>
              </>
            )}
          </div>
          <div className='ovo-metrics'>
            {measure && (
              <div className='ovo-metric'>
                <b>{formatAl(Math.max(0, measure.total - measure.done))}</b>
                <span>{measure.unit || 'njësi'} mbeten</span>
              </div>
            )}
            <div className='ovo-metric'>
              <b>
                {doneCount}/{steps.length}
              </b>
              <span>hapa të kryer</span>
            </div>
            {openPhase?.forecastDate && (
              <div className='ovo-metric'>
                <b>{formatDate(openPhase.forecastDate, 'd MMM')}</b>
                <span>përfundon {openPhase.nr} me këtë ritëm</span>
              </div>
            )}
          </div>
          <ul className='ovo-steps'>
            {steps.map((s, i) => (
              <li
                key={s.key}
                className={`ovo-step${i === open ? ' ovo-step--open' : i > open && open >= 0 ? ' ovo-step--later' : ''}`}
              >
                <span>
                  {s.code ? `${s.code} ` : ''}
                  {s.label}
                  {s.note && (i === open || s.percent === null) && (
                    <small>{s.note}</small>
                  )}
                </span>
                {s.percent === null ? (
                  <span />
                ) : (
                  <span className='ovo-bar' aria-hidden>
                    <span style={{ width: `${s.percent}%` }} />
                  </span>
                )}
                <span className='ovo-step__pct'>
                  {s.percent === null ? '' : `${s.percent}%`}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className='ovo-spacer' />
      {project.nextStep && <NextStep>{project.nextStep}</NextStep>}
      <Foot
        who={
          openPhase?.responsible?.fullName ??
          openPhase?.responsibleText ??
          project.currentPhase?.person?.fullName ??
          null
        }
        role={openPhase ? `faza ${openPhase.nr}` : null}
        when={
          openPhase?.planEnd ? formatDate(openPhase.planEnd, 'd MMM') : null
        }
      />
      <Link className='opc-link' to={terreniProjectPath(project.id)}>
        Hap Terrenin →
      </Link>
    </Panel>
  );
};

// ---------- 2. Materiali ----------

const MaterialPanel = ({
  transport,
  onOpen,
  canOpen,
}: Pick<OwnerOverviewProps, 'transport' | 'onOpen' | 'canOpen'>) => {
  // The stage's material screen, else Transporti (it lists the material).
  const target = canOpen('material')
    ? 'material'
    : canOpen('transport')
      ? 'transport'
      : null;
  const summary =
    transport.state === 'ok' ? materialSummary(transport.data) : null;
  const rows = summary?.rows ?? [];
  const { shown, more } = useReveal(rows, 4);
  const tag = !summary ? undefined : summary.damaged > 0 ? (
    <Tag tone='warning'>{summary.damaged} të dëmtuara</Tag>
  ) : summary.toSend > 0 ? (
    <Tag tone='warning'>Pret dërgesë</Tag>
  ) : rows.length > 0 ? (
    <Tag tone='success'>Në objekt</Tag>
  ) : undefined;
  return (
    <Panel
      className='ovo-material'
      icon={IconPackages}
      title='Materiali'
      onTitle={target ? () => onOpen(target) : undefined}
      tag={tag}
    >
      {!summary ? (
        <FeedNote feed={transport} />
      ) : (
        <>
          {summary.panels && (
            <>
              <div className='ovo-key'>
                <b>{formatAl(summary.panels.onSite)}</b>
                <span>
                  nga {formatAl(summary.panels.needed)} panele në objekt
                </span>
              </div>
              {summary.percent !== null && (
                <div
                  className='ovo-bar'
                  role='img'
                  aria-label={`${formatAl(summary.percent, 2)}% e paneleve në objekt`}
                >
                  <span style={{ width: `${summary.percent}%` }} />
                </div>
              )}
            </>
          )}
          {rows.length === 0 ? (
            <p className='ovo-muted'>Nuk ka material të regjistruar.</p>
          ) : (
            <ul className='ovo-list'>
              {shown.map((r) => (
                <li key={r.key}>
                  <strong>{r.name}</strong>
                  <small>
                    {formatAl(r.onSite)}
                    {r.needed !== null ? ` nga ${formatAl(r.needed)}` : ''}{' '}
                    {STOCK_UNIT_LABELS[r.unit] ?? r.unit} në objekt
                    {r.damaged > 0
                      ? ` · ${formatAl(r.damaged)} të dëmtuara`
                      : ''}
                  </small>
                </li>
              ))}
            </ul>
          )}
          {more}
          <div className='ovo-spacer' />
          {(summary.toSend > 0 || summary.damaged > 0) && (
            <NextStep>
              {[
                summary.toSend > 0
                  ? `${formatAl(summary.toSend)} për dërgesë`
                  : null,
                summary.damaged > 0
                  ? `${formatAl(summary.damaged)} për zëvendësim`
                  : null,
              ]
                .filter(Boolean)
                .join(' dhe ')}
              .
            </NextStep>
          )}
        </>
      )}
    </Panel>
  );
};

// ---------- 3. Kërkon vendimin tënd ----------

type Pending = { request: FazaRequestView; phase: FazaView; approve: boolean };

const requestTitle = (r: FazaRequestView, phase: FazaView) =>
  r.kind === 'AFAT'
    ? `Afat i ri për ${phase.nr} ${phase.title}`
    : `Person tjetër për ${phase.nr} ${phase.title}`;

const consequence = (p: Pending) => {
  const { request: r, phase } = p;
  if (!p.approve) return 'Kërkesa refuzohet dhe plani mbetet siç është.';
  if (r.kind === 'AFAT') {
    const moved = r.impact.length;
    return `Afati i fazës ${phase.nr} kalon${r.oldEnd ? ` nga ${formatDate(r.oldEnd, 'd MMM')}` : ''}${r.newEnd ? ` në ${formatDate(r.newEnd, 'd MMM')}` : ''}.${moved > 0 ? ` Zhvendosen edhe ${moved} faza të tjera.` : ''}`;
  }
  return `Faza ${phase.nr} kalon te ${r.newUser?.fullName ?? 'personi i ri'}.`;
};

const DecisionsPanel = ({
  project,
  plan,
}: Pick<OwnerOverviewProps, 'project' | 'plan'>) => {
  const decide = useDecideRequest();
  const [pending, setPending] = useState<Pending | null>(null);
  const [failed, setFailed] = useState(false);
  // Set at once on the first click, so a quick second one sends nothing.
  const sending = useRef(false);
  const planData = plan.state === 'ok' ? plan.data : null;
  const hasService = planData !== null;
  const canDecide = planData?.can.editPlan === true;
  const requests = planData
    ? planData.phases
        .filter((p) => p.request)
        .map((p) => ({ phase: p, request: p.request as FazaRequestView }))
    : [];
  const attention = attentionItems(project.alerts, project.waits);
  const { shown, more } = useReveal(attention, 3);

  const confirm = () => {
    if (!pending || sending.current) return;
    sending.current = true;
    setFailed(false);
    decide.mutate(
      { id: pending.request.id, approve: pending.approve },
      {
        onSuccess: () => setPending(null),
        onError: () => setFailed(true),
        onSettled: () => {
          sending.current = false;
        },
      },
    );
  };

  return (
    <Panel
      className='ovo-decisions'
      icon={IconGavel}
      title={hasService ? 'Kërkon vendimin tënd' : 'Kërkon vëmendje'}
      tag={
        hasService && requests.length > 0 ? (
          <span className='ovo-tag' aria-label={`${requests.length} në pritje`}>
            {requests.length}
          </span>
        ) : undefined
      }
    >
      {hasService &&
        (requests.length === 0 ? (
          <p className='ovo-muted'>Nuk ka vendime në pritje.</p>
        ) : (
          requests.map(({ phase, request }) => (
            <div key={request.id} className='ovo-dec'>
              <strong>{requestTitle(request, phase)}</strong>
              <span>{request.reason}</span>
              <small>
                {request.requestedBy
                  ? `Kërkoi ${request.requestedBy.fullName}`
                  : 'Kërkesë'}
                {` · ${formatDate(request.createdAt, 'd MMM')}`}
              </small>
              {canDecide ? (
                <div className='ovo-dec__btns'>
                  <button
                    type='button'
                    className='ovo-btn-white'
                    onClick={() =>
                      setPending({ request, phase, approve: true })
                    }
                  >
                    Prano
                  </button>
                  <button
                    type='button'
                    className='ovo-btn-outline'
                    onClick={() =>
                      setPending({ request, phase, approve: false })
                    }
                  >
                    Refuzo
                  </button>
                </div>
              ) : null}
            </div>
          ))
        ))}
      {plan.state === 'pending' && <FeedNote feed={plan} />}
      {/* Real waits and warnings: information only. */}
      {attention.length > 0 && (
        <>
          {hasService && <small>Kërkon vëmendje</small>}
          {shown.map((a) => (
            <div key={a.key} className='ovo-dec'>
              <strong>{a.title}</strong>
              {a.detail !== a.title && <span>{a.detail}</span>}
            </div>
          ))}
          {more}
        </>
      )}
      {!hasService && attention.length === 0 && plan.state !== 'pending' && (
        <p className='ovo-muted'>Nuk ka vendime në pritje.</p>
      )}

      <Modal
        opened={pending !== null}
        onClose={() => {
          if (!decide.isPending) {
            setPending(null);
            setFailed(false);
          }
        }}
        title='Konfirmo vendimin'
        centered
        radius='lg'
      >
        {pending && (
          <>
            <Text fw={650} mb={6}>
              {requestTitle(pending.request, pending.phase)}
            </Text>
            <Text size='sm' mb='md'>
              {consequence(pending)}
            </Text>
            {failed && (
              <Text size='sm' c='danger' mb='md' role='alert'>
                Vendimi nuk u ruajt. Provo përsëri.
              </Text>
            )}
            <div
              style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}
            >
              <Button
                variant='default'
                disabled={decide.isPending}
                onClick={() => {
                  setPending(null);
                  setFailed(false);
                }}
              >
                Anulo
              </Button>
              <Button
                loading={decide.isPending}
                disabled={decide.isPending}
                onClick={confirm}
              >
                Konfirmo
              </Button>
            </div>
          </>
        )}
      </Modal>
    </Panel>
  );
};

// ---------- 4. Transporti ----------

const TransportPanel = ({
  transport,
  onOpen,
  canOpen,
  now,
}: Pick<OwnerOverviewProps, 'transport' | 'onOpen' | 'canOpen' | 'now'>) => {
  const tab = transport.state === 'ok' ? transport.data : null;
  const s = tab ? transportSummary(tab) : null;
  const { shown, more } = useReveal(s?.trips ?? [], 3);
  return (
    <Panel
      className='ovo-transport'
      icon={IconTruckDelivery}
      title='Transporti'
      onTitle={canOpen('transport') ? () => onOpen('transport') : undefined}
      tag={
        s && s.openCount > 0 ? <Tag>{s.openCount} të hapura</Tag> : undefined
      }
    >
      {!s || !tab ? (
        <FeedNote feed={transport} />
      ) : (
        <>
          <div className='ovo-key'>
            <b>{s.doneCount}</b>
            <span>dërgesa të kryera</span>
          </div>
          {s.trips.length > 0 && (
            <div className='ovo-segs' aria-hidden>
              {s.trips
                .slice()
                .reverse()
                .slice(0, 12)
                .map((t) => (
                  <span key={t.id} data-on={tripOpen(t) ? 'open' : 'done'} />
                ))}
            </div>
          )}
          {s.next && (
            <p className='ovo-muted'>
              {s.next.number} {dayText(s.next.day, now).toLowerCase()} në{' '}
              {s.next.windowFrom}
              {s.budget
                ? ` · ${euroFromCents(s.budget.spentCents)} nga ${euroFromCents(s.budget.budgetCents)}`
                : ''}
            </p>
          )}
          {s.trips.length === 0 ? (
            <p className='ovo-muted'>Ende pa dërgesa për këtë projekt.</p>
          ) : (
            <ul className='ovo-list'>
              {shown.map((t) => (
                <li key={t.id}>
                  <strong>{t.number}</strong>
                  <small>
                    {dayText(t.day, now)} · {t.windowFrom}
                    {tripOpen(t) ? ' · e hapur' : ' · e pranuar'}
                  </small>
                </li>
              ))}
            </ul>
          )}
          {more}
          <div className='ovo-spacer' />
          {tab.numbers.openRequests > 0 && (
            <NextStep>
              {tab.numbers.openRequests === 1
                ? '1 kërkesë pret planifikimin'
                : `${tab.numbers.openRequests} kërkesa presin planifikimin`}
              {tab.numbers.openRequestWords.length > 0
                ? `: ${tab.numbers.openRequestWords.join(', ')}.`
                : '.'}
            </NextStep>
          )}
        </>
      )}
    </Panel>
  );
};

// ---------- 5. Problemet ----------

const IssuesPanel = ({
  project,
  onOpen,
  onAddIssue,
}: Pick<OwnerOverviewProps, 'project' | 'onOpen' | 'onAddIssue'>) => {
  const s = issueSummary(project.issues);
  return (
    <Panel
      className='ovo-issues'
      icon={IconTool}
      title='Problemet'
      onTitle={() => onOpen('issues')}
      tag={s.openCount > 0 ? <Tag tone='danger'>{s.openCount}</Tag> : undefined}
      label={`Problemet, ${s.openCount} të hapura`}
    >
      {s.openCount === 0 ? (
        <p className='ovo-muted'>Nuk ka probleme të hapura.</p>
      ) : (
        <ul className='ovo-list'>
          {s.top.map((i) => (
            <li key={i.id}>
              <small>
                Hapur më {formatDate(i.createdAt, 'd MMM')}
                {i.createdBy ? ` · raportoi ${i.createdBy.fullName}` : ''}
              </small>
              <button
                type='button'
                className='opc-link'
                style={{ padding: 0, color: 'inherit', fontWeight: 650 }}
                onClick={() => onOpen('issues')}
              >
                {i.title}
              </button>
            </li>
          ))}
        </ul>
      )}
      {s.resolvedCount > 0 && (
        <p className='ovo-muted'>
          {s.resolvedCount === 1
            ? '1 problem i zgjidhur'
            : `${s.resolvedCount} probleme të zgjidhura`}
        </p>
      )}
      <div className='ovo-spacer' />
      {onAddIssue && (
        <button
          type='button'
          className='opc-btn opc-btn--ghost'
          style={{ alignSelf: 'flex-start' }}
          onClick={onAddIssue}
        >
          <IconPlus size={16} aria-hidden /> Shto problem
        </button>
      )}
    </Panel>
  );
};

// ---------- 6. Paratë ----------

const MoneyPanel = ({
  project,
  finance,
  onOpen,
}: Pick<OwnerOverviewProps, 'project' | 'finance' | 'onOpen'>) => {
  const m =
    finance.state === 'ok'
      ? moneySummary(
          finance.data.invoices,
          finance.data.totals,
          project.valueEur,
        )
      : null;
  const value =
    project.valueEur !== null ? `${formatAl(project.valueEur, 2)} €` : null;
  return (
    <Panel
      className='ovo-money'
      icon={IconCash}
      title='Paratë'
      onTitle={() => onOpen('money')}
      tag={
        m && m.count > 0 ? (
          m.overdueEur > 0 ? (
            <Tag tone='danger'>Me vonesë</Tag>
          ) : (
            <Tag tone='success'>Sipas planit</Tag>
          )
        ) : undefined
      }
    >
      {m && m.next ? (
        <div className='ovo-key'>
          <b>{formatAl(m.next.balanceEur, 2)} €</b>
          <span>
            fatura e radhës · afati {formatDate(m.next.dueDate, 'd MMM')}
          </span>
        </div>
      ) : (
        <div className='ovo-key'>
          <b>{value ?? 'E pacaktuar'}</b>
          <span>vlera e projektit</span>
        </div>
      )}
      {m && m.count > 0 && (
        <div className='ovo-segs' aria-hidden>
          {Array.from({ length: m.count }, (_, i) => (
            <span key={i} data-on={i < m.paidCount ? 'done' : undefined} />
          ))}
        </div>
      )}
      {m ? (
        <dl className='ovo-dl'>
          {value && <Row label='Vlera e kontratës' value={value} />}
          <Row
            label='Arkëtuar'
            value={`${formatAl(m.collectedEur, 2)} €${m.collectedPercent !== null ? ` · ${m.collectedPercent}%` : ''}`}
          />
          {m.openEur > 0 && (
            <Row
              label='Faturuar, pa u paguar'
              value={`${formatAl(m.openEur, 2)} €`}
            />
          )}
          {m.futureEur !== null && m.futureEur > 0 && (
            <Row
              label='Për t’u faturuar'
              value={`${formatAl(m.futureEur, 2)} €`}
            />
          )}
          {m.count > 0 && (
            <Row
              label='Fatura të paguara'
              value={`${m.paidCount} nga ${m.count}`}
            />
          )}
        </dl>
      ) : (
        <FeedNote feed={finance} />
      )}
    </Panel>
  );
};

// ---------- 7. Dokumentet ----------

const DocsPanel = ({
  files,
  onOpen,
}: Pick<OwnerOverviewProps, 'files' | 'onOpen'>) => {
  const stored = files.state === 'ok' ? storedFiles(files.data) : null;
  return (
    <Panel
      className='ovo-docs'
      icon={IconFolder}
      title='Dokumentet'
      onTitle={() => onOpen('documents')}
    >
      {!stored ? (
        <FeedNote feed={files} />
      ) : (
        <>
          <div className='ovo-key'>
            <b>{stored.length}</b>
            <span>dokumente të ruajtura</span>
          </div>
          {stored.length > 0 && (
            <p className='ovo-muted'>
              {fileGroups(stored)
                .map((g) => `${g.label} ${g.count}`)
                .join(', ')}
            </p>
          )}
        </>
      )}
    </Panel>
  );
};

// ---------- 8. Ekipi i projektit ----------

const TeamPanel = ({
  project,
  plan,
}: Pick<OwnerOverviewProps, 'project' | 'plan'>) => {
  const planData = plan.state === 'ok' && plan.data.started ? plan.data : null;
  const team = mergeTeam({
    manager: project.manager,
    lead: planData?.lead ?? null,
    phases: planData?.phases ?? [],
    current:
      !planData && project.currentPhase
        ? { person: project.currentPhase.person, nr: project.currentPhase.nr }
        : null,
  });
  const { shown, more } = useReveal(team, 6);
  return (
    <Panel className='ovo-team' icon={IconUsers} title='Ekipi i projektit'>
      {team.length === 0 ? (
        <p className='ovo-muted'>Ende pa njerëz të caktuar.</p>
      ) : (
        <ul className='ovo-list'>
          {shown.map((m) => (
            <li key={m.id} className='ovo-team-row'>
              <span className='ovo-av' aria-hidden>
                {m.initials}
              </span>
              <span>
                <strong>{m.name}</strong>
                <small>{m.role}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {more}
    </Panel>
  );
};

// ---------- 9. 7 ditët e ardhshme ----------

const CalendarPanel = ({
  project,
  now,
}: Pick<OwnerOverviewProps, 'project' | 'now'>) => {
  const events = nextSevenDays(project.events, now);
  return (
    <Panel
      className='ovo-calendar'
      icon={IconCalendarEvent}
      title='7 ditët e ardhshme'
    >
      {events.length === 0 ? (
        <p className='ovo-muted'>Asgjë e planifikuar në 7 ditët e ardhshme.</p>
      ) : (
        <ul className='ovo-list'>
          {events.map((e) => (
            <li key={e.id}>
              <small>
                {dayText(e.date, now)}
                {e.time ? ` · ${e.time}` : ''}
              </small>
              <strong>{e.title}</strong>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
};

// ---------- 10. Lëvizjet e fundit ----------

const HistoryPanel = ({
  history,
  onOpen,
  canOpen,
  now,
}: Pick<OwnerOverviewProps, 'history' | 'onOpen' | 'canOpen' | 'now'>) => {
  const entries = history.state === 'ok' ? recentHistory(history.data) : null;
  return (
    <Panel
      className='ovo-history'
      icon={IconHistory}
      title='Lëvizjet e fundit'
      onTitle={canOpen('history') ? () => onOpen('history') : undefined}
    >
      {!entries ? (
        <FeedNote feed={history} />
      ) : entries.length === 0 ? (
        <p className='ovo-muted'>Ende pa lëvizje.</p>
      ) : (
        <ul className='ovo-list'>
          {entries.map((e, i) => {
            const day = e.date.slice(0, 10);
            const near = nearDayWord(day, now);
            return (
              <li key={`${e.date}-${i}`}>
                <small>
                  {near ?? formatDate(e.date, 'd MMM')}
                  {e.date.length > 10 ? `, ${formatDate(e.date, 'HH:mm')}` : ''}
                </small>
                <strong>
                  {e.person ? `${e.person.fullName}: ` : ''}
                  {e.text}
                </strong>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
};

// ---------- 11. Karta teknike ----------

const TechPanel = ({ project }: Pick<OwnerOverviewProps, 'project'>) => {
  const { rows } = technicalRows({
    clientName: project.client.name,
    code: project.code,
    capacityKw: project.capacityKw,
    panels: project.panels,
    inverter: project.inverter,
    roofDescription: project.roofDescription,
    connection: project.connection,
    batteryKwh: project.batteryKwh,
    monthlyConsumptionKwh: project.monthlyConsumptionKwh,
    connectionLabel: GRID_CONNECTION_LABELS[project.connection],
  });
  return (
    <Panel className='ovo-tech' icon={IconCpu} title='Karta teknike'>
      <dl className='ovo-dl'>
        {rows.map((r) => (
          <Row key={r.label} label={r.label} value={r.value} />
        ))}
      </dl>
    </Panel>
  );
};

// ---------- The grid ----------

const FEED_NAMES: [
  keyof Pick<
    OwnerOverviewProps,
    'plan' | 'transport' | 'finance' | 'files' | 'history'
  >,
  string,
][] = [
  ['plan', 'planin e fazave'],
  ['transport', 'materialin dhe transportin'],
  ['finance', 'paratë'],
  ['files', 'dokumentet'],
  ['history', 'lëvizjet'],
];

/**
 * Përmbledhja: eleven panels, one scrolling page. A feed that fails keeps
 * the other panels usable and is named once on top.
 */
const OwnerProjectOverview = (props: OwnerOverviewProps) => {
  const failed = FEED_NAMES.filter(([k]) => props[k].state === 'failed').map(
    ([, name]) => name,
  );
  const loading = FEED_NAMES.some(([k]) => props[k].state === 'pending');
  return (
    <>
      {loading && (
        <p className='opc-status' role='status'>
          Po ngarkohen të dhënat e projektit…
        </p>
      )}
      {failed.length > 0 && (
        <p className='opc-status opc-status--bad' role='alert'>
          Nuk u ngarkuan të gjitha të dhënat për {failed.join(', ')}.
        </p>
      )}
      <div className='ovo-grid'>
        <WorkPanel {...props} />
        <MaterialPanel {...props} />
        <DecisionsPanel {...props} />
        <TransportPanel {...props} />
        <IssuesPanel {...props} />
        <MoneyPanel {...props} />
        <DocsPanel {...props} />
        <TeamPanel {...props} />
        <CalendarPanel {...props} />
        <HistoryPanel {...props} />
        <TechPanel {...props} />
      </div>
    </>
  );
};

export default OwnerProjectOverview;
