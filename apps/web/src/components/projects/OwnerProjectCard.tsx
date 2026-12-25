import '@fontsource-variable/inter';
import './OwnerProjectCard.css';
import { Button, Modal, Tooltip } from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconArrowRight,
  IconBolt,
  IconBuildingStore,
  IconCheck,
  IconChevronRight,
  IconCircle,
  IconCircleCheck,
  IconCircleHalf2,
  IconClipboardSearch,
  IconCurrencyEuro,
  IconFileText,
  IconFlag,
  IconPackages,
  IconPlus,
  IconSolarPanel2,
  IconX,
  type Icon,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import projectArt from '@/assets/projects/project-solar.svg';
import { AlertList, ProjectMoreMenu } from '@/components/projects';
import {
  ChecklistState,
  ProjectStage,
  type IProjectDetail,
} from '@/interfaces';
import {
  ITEM_STATE_LABEL,
  nextAction,
  phaseLook,
  phasePlanLines,
  powerText,
  stageIndex,
  statusPill,
  valueText,
  warningsLabel,
  type OwnerProgress,
} from './ownerCardData';
import { useBackToList, useFocusOnMount, usePinnedBar } from './ownerHooks';

// The owner's project card (Kartela): the banner, «Hapi i radhës» with the
// two figures, the five phases and the strip of four buttons. The page
// (OwnerProjectPage) owns the state; these pieces only draw it.

const PHASE_ICON: Record<ProjectStage, Icon> = {
  [ProjectStage.REQUEST]: IconClipboardSearch,
  [ProjectStage.OFFER]: IconFileText,
  [ProjectStage.MATERIAL]: IconPackages,
  [ProjectStage.INSTALLATION]: IconPlus,
  [ProjectStage.HANDOVER]: IconSolarPanel2,
};

// ---------- The ring ----------

const Ring = ({ progress }: { progress: OwnerProgress }) => {
  const r = 44;
  const c = 2 * Math.PI * r;
  const share = progress.overall === null ? 0 : progress.overall / 100;
  const name = `Progresi i projektit ${progress.overallText}, ${progress.complete} nga 5 faza të përfunduara. ${progress.basis}.`;
  return (
    <Tooltip label={progress.basis} withArrow multiline w={240}>
      <div className='opc-ring' role='img' aria-label={name}>
        <svg viewBox='0 0 104 104' aria-hidden>
          <circle
            className='opc-ring__track'
            cx='52'
            cy='52'
            r={r}
            fill='none'
            strokeWidth='6'
            strokeDasharray='2 4'
          />
          {share > 0 && (
            <circle
              className='opc-ring__fill'
              cx='52'
              cy='52'
              r={r}
              fill='none'
              stroke='var(--opc-mint)'
              strokeWidth='7'
              strokeLinecap='round'
              strokeDasharray={`${c * Math.min(1, Math.max(0, share))} ${c}`}
            />
          )}
        </svg>
        <div style={{ textAlign: 'center' }} aria-hidden>
          <div className='opc-ring__val'>{progress.overallText}</div>
          <div className='opc-ring__sub'>{progress.complete}/5 faza</div>
        </div>
      </div>
    </Tooltip>
  );
};

// ---------- Banner ----------

export const OwnerBanner = ({
  project,
  progress,
}: {
  project: IProjectDetail;
  progress: OwnerProgress;
}) => {
  const back = useBackToList();
  return (
    <header className='opc-banner'>
      <img className='opc-banner__art' src={projectArt} alt='' />
      <div className='opc-banner__text'>
        <button type='button' className='opc-back' onClick={back}>
          <IconArrowLeft size={16} aria-hidden />
          Kthehu
        </button>
        <h1 className='opc-title'>{project.title}</h1>
        <div className='opc-client'>
          <span className='opc-client__who'>
            <IconBuildingStore size={17} aria-hidden />
            <span>
              Klienti <b>{project.client.name}</b>
            </span>
          </span>
          {project.code && <span className='opc-code'>{project.code}</span>}
        </div>
      </div>
      <div className='opc-banner__meter'>
        <Ring progress={progress} />
      </div>
      <div className='opc-menu'>
        <ProjectMoreMenu />
      </div>
    </header>
  );
};

// ---------- Facts: «Hapi i radhës», power, value ----------

export const OwnerFacts = ({
  project,
  onOpenList,
  onOpenWarnings,
}: {
  project: IProjectDetail;
  onOpenList: () => void;
  onOpenWarnings: () => void;
}) => {
  const pill = statusPill(project);
  const action = nextAction(project);
  const warns = project.alerts.length;
  return (
    <div className='opc-facts'>
      <section className='opc-card opc-action' aria-label='Hapi i radhës'>
        <div className='opc-row'>
          <span className='opc-label'>
            <IconFlag size={17} aria-hidden /> Hapi i radhës
          </span>
          <span className={`opc-pill opc-pill--${pill.tone}`}>
            {pill.tone === 'late' && (
              <IconAlertTriangle size={13} aria-hidden />
            )}
            {pill.text}
          </span>
        </div>
        <div className='opc-action__main'>
          <p
            className={`opc-action__text${action.known ? '' : ' opc-action__text--quiet'}`}
          >
            {action.text}
          </p>
          {action.steps && (
            <span className='opc-steps'>
              {action.steps.done}/{action.steps.total} hapa
            </span>
          )}
        </div>
        <div className='opc-row'>
          <button type='button' className='opc-btn' onClick={onOpenList}>
            Shiko listën <IconArrowRight size={16} aria-hidden />
          </button>
          {warns > 0 && (
            <button
              type='button'
              className='opc-link opc-link--late'
              onClick={onOpenWarnings}
              aria-haspopup='dialog'
            >
              <IconAlertTriangle size={15} aria-hidden />
              {warningsLabel(warns)}
              <IconChevronRight size={14} aria-hidden />
            </button>
          )}
        </div>
      </section>
      <section className='opc-card opc-fact' aria-label='Fuqia e sistemit'>
        <span className='opc-icon' aria-hidden>
          <IconBolt size={20} />
        </span>
        <span className='opc-fact__label'>Fuqia e sistemit</span>
        <span
          className={`opc-fact__value opc-head${project.capacityKw === null ? ' opc-fact__value--quiet' : ''}`}
        >
          {powerText(project.capacityKw)}
        </span>
      </section>
      <section className='opc-card opc-fact' aria-label='Vlera e projektit'>
        <span className='opc-icon' aria-hidden>
          <IconCurrencyEuro size={20} />
        </span>
        <span className='opc-fact__label'>Vlera e projektit</span>
        <span
          className={`opc-fact__value opc-head${project.valueEur === null ? ' opc-fact__value--quiet' : ''}`}
        >
          {valueText(project.valueEur, project.stage)}
        </span>
      </section>
    </div>
  );
};

// ---------- The five phases ----------

export const OwnerPhases = ({
  project,
  progress,
  selected,
  onSelect,
}: {
  project: IProjectDetail;
  progress: OwnerProgress;
  selected: ProjectStage | null;
  onSelect: (stage: ProjectStage) => void;
}) => {
  const current = stageIndex(project.stage);
  return (
    <section aria-labelledby='opc-phases-title'>
      <div className='opc-section-head'>
        <h2 id='opc-phases-title'>Fazat e projektit</h2>
        <span>Faza {current + 1} nga 5</span>
      </div>
      <ul className='opc-phase-list' style={{ marginTop: 14 }}>
        {progress.phases.map((phase, i) => {
          const look = phaseLook(i, current, phase.percent);
          const PhaseIcon = PHASE_ICON[phase.stage];
          const pct = phase.percent;
          const weight =
            phase.weight !== null
              ? `Pesha në projekt ${Math.round(phase.weight * 1000) / 10}%`
              : null;
          return (
            <li key={phase.stage}>
              <button
                type='button'
                className={`opc-phase opc-phase--${look.tone}`}
                aria-pressed={selected === phase.stage}
                aria-current={i === current ? 'step' : undefined}
                aria-label={`Faza ${phase.number}, ${phase.name}: ${look.label}, ${pct === null ? 'pa të dhëna' : `${pct}%`}${weight ? `, ${weight}` : ''}. Hap listën.`}
                onClick={() => onSelect(phase.stage)}
              >
                {weight && (
                  <span className='opc-phase__weight' aria-hidden>
                    {weight}
                  </span>
                )}
                <span className='opc-phase__top'>
                  <span className='opc-phase__nr' aria-hidden>
                    {look.tone === 'done' ? (
                      <IconCheck size={15} stroke={3} />
                    ) : (
                      phase.number
                    )}
                  </span>
                  <PhaseIcon
                    className='opc-phase__icon'
                    size={21}
                    aria-hidden
                  />
                </span>
                <span className='opc-phase__name'>{phase.name}</span>
                <span className='opc-phase__meta' aria-hidden>
                  <span>{look.label}</span>
                  {pct === null ? (
                    <span className='opc-phase__unknown'>—</span>
                  ) : (
                    <b>{pct}%</b>
                  )}
                </span>
                <span
                  className={`opc-bar${pct === null ? ' opc-bar--unknown' : ''}`}
                  aria-hidden
                >
                  {pct !== null && <span style={{ width: `${pct}%` }} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

// ---------- An opened phase ----------

const TASK_ICON: Record<ChecklistState, Icon> = {
  [ChecklistState.DONE]: IconCircleCheck,
  [ChecklistState.PARTIAL]: IconCircleHalf2,
  [ChecklistState.TODO]: IconCircle,
};

export const OwnerPhaseDetail = ({
  project,
  progress,
  stage,
  onClose,
}: {
  project: IProjectDetail;
  progress: OwnerProgress;
  stage: ProjectStage;
  onClose: () => void;
}) => {
  const heading = useFocusOnMount<HTMLHeadingElement>(stage);
  const phase = progress.phases[stageIndex(stage)];
  if (!phase) return null;
  const items = project.checklist[stage] ?? [];
  const plan = phasePlanLines(phase);
  return (
    <section className='opc-card opc-detail' aria-labelledby='opc-phase-detail'>
      {plan && (
        <div className='opc-plan'>
          {plan.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>
      )}
      <div className='opc-detail__head'>
        <h2 id='opc-phase-detail' ref={heading} tabIndex={-1}>
          {phase.name}
        </h2>
        <button
          type='button'
          className='opc-close'
          onClick={onClose}
          aria-label='Mbyll listën'
        >
          <IconX size={18} />
        </button>
      </div>
      {items.length === 0 ? (
        <p className='opc-empty'>Nuk ka hapa të regjistruar për këtë fazë.</p>
      ) : (
        <ul className='opc-tasks'>
          {items.map((item) => {
            const StateIcon = TASK_ICON[item.state];
            return (
              <li key={item.id} className={`opc-task opc-task--${item.state}`}>
                <span className='opc-task__label'>
                  <StateIcon size={17} aria-hidden />
                  {item.code && (
                    <span className='opc-task__code'>{item.code}</span>
                  )}
                  <span>
                    {item.label}
                    {item.note ? ` (${item.note})` : ''}
                  </span>
                </span>
                <span className='opc-task__state'>
                  {ITEM_STATE_LABEL[item.state]}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

// ---------- The bottom strip ----------

/** One button of the strip: «Përmbledhja», «Hapat» or a tab of the phase. */
export interface OwnerNavItem {
  key: string;
  label: string;
  icon: Icon;
  /** A count worth seeing (open issues); none when unknown or zero. */
  badge?: { n: number; tone: 'warning' | 'danger'; say: string } | null;
}

export const OwnerNav = ({
  items,
  active,
  onSelect,
  pinned = false,
}: {
  items: OwnerNavItem[];
  active: string | null;
  onSelect: (key: string) => void;
  /** Kartela: pinned to the bottom of the screen while the page scrolls. */
  pinned?: boolean;
}) => {
  const { spacer, bar, box } = usePinnedBar<HTMLDivElement, HTMLElement>();
  const nav = (
    <nav
      ref={bar}
      aria-label='Pjesët e projektit'
      className={`opc-nav${pinned ? ' opc-nav--pinned' : ' opc-nav--compact'}`}
      style={{
        ['--opc-nav-n' as string]: items.length,
        ...(pinned && box.width ? { left: box.left, width: box.width } : {}),
      }}
    >
      {items.map(({ key, label, icon: NavIcon, badge }) => (
        <button
          key={key}
          type='button'
          className='opc-nav__btn'
          aria-current={active === key ? 'true' : undefined}
          aria-label={badge ? `${label}, ${badge.say}` : undefined}
          onClick={() => onSelect(key)}
        >
          <NavIcon size={18} aria-hidden />
          <span>{label}</span>
          {badge && (
            <span className={`opc-badge opc-badge--${badge.tone}`} aria-hidden>
              {badge.n}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
  if (!pinned) return nav;
  // The spacer keeps the bar's room at the end of the page, so nothing
  // ends up hidden behind it.
  return (
    <>
      <div
        ref={spacer}
        aria-hidden
        className='opc-nav-spacer'
        style={{ height: box.height }}
      />
      {nav}
    </>
  );
};

// ---------- Paralajmërimet ----------

export const OwnerWarnings = ({
  project,
  opened,
  onClose,
}: {
  project: IProjectDetail;
  opened: boolean;
  onClose: () => void;
}) => (
  <Modal
    opened={opened}
    onClose={onClose}
    title='Paralajmërimet'
    centered
    radius='lg'
    // Mantine keeps focus inside, closes on Escape and gives focus back.
    trapFocus
    returnFocus
  >
    <AlertList alerts={project.alerts} />
    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
      <Button onClick={onClose}>Mbyll</Button>
    </div>
  </Modal>
);

// ---------- A detail view in place of the main content ----------

export const OwnerSectionView = ({
  title,
  actions,
  children,
}: {
  title: string;
  /** The tab's own buttons (TabActions), on the right as on the profile. */
  actions?: ReactNode;
  children: ReactNode;
}) => {
  const heading = useFocusOnMount<HTMLHeadingElement>(title);
  // The profile's tab content as it was: no frame or title of the
  // Kartela's around it (the strip says which tab is open).
  return (
    <section className='opc-tab' aria-labelledby='opc-section-title'>
      <h2 id='opc-section-title' ref={heading} tabIndex={-1} className='opc-sr'>
        {title}
      </h2>
      {actions}
      <div className='opc-plain flex flex-col gap-4 text-default'>
        {children}
      </div>
    </section>
  );
};
