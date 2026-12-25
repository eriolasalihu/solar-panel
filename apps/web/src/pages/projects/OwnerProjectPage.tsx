import { Button } from '@mantine/core';
import {
  IconArrowLeft,
  IconChecklist,
  IconLayoutDashboard,
  IconPlus,
} from '@tabler/icons-react';
import {
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  useProjectFiles,
  useProjectFinance,
  useProjectHistory,
} from '@/api/queries';
import { Callout, Panel, TabActionsSlot } from '@/components/common';
import { AssignTaskModal } from '@/components/dashboard';
import {
  OwnerBanner,
  OwnerFacts,
  OwnerNav,
  OwnerPhaseDetail,
  OwnerPhases,
  OwnerProjectOverview,
  OwnerSectionView,
  OwnerWarnings,
  ownerProgress,
  ownerViewReducer,
  initialView,
  activeNav,
  useFocusOnMount,
  type Feed,
  type OwnerNavItem,
  type OwnerSection,
  ProjectDocumentsSection,
  ProjectHistorySection,
  ProjectIssuesSection,
  ProjectMaterialDocsSection,
  ProjectMaterialSection,
  ProjectOffersSection,
  ProjectPaymentsSection,
  ProjectReportsSection,
  ProjectSiteShipmentsSection,
  ProjectWaitsSection,
  StageFieldReports,
} from '@/components/projects';
import ProjectMoneyV2 from '@/features/finance/components/ProjectMoneyV2';
import { useFinanceStatus } from '@/features/finance/queries';
import { FazatTab } from '@/features/fazat/components';
import { useFazatAccess, useFazatPlan } from '@/features/fazat/queries';
import { terreniProjectPath } from '@/features/terreni/routes';
import {
  ProjectDeliveryNotes,
  ProjectTransportMoney,
  ProjectTransportTab,
} from '@/features/transporti/components';
import {
  useProjectTransport,
  useTransportiMe,
} from '@/features/transporti/queries';
import {
  useProjectActions,
  useProjectProfileTab,
  useProjectStageView,
  useStageFilter,
  stagePeriodText,
  useTaskAccess,
} from '@/hooks';
import { PROJECT_STAGES } from '@/config';
import {
  DealOutcome,
  IssueStatus,
  ProjectStage,
  ProjectStatus,
  type ProjectProfileTab,
} from '@/interfaces';

const SECTION_TITLE: Record<OwnerSection, string> = {
  field: 'Terreni',
  documents: 'Dokumentet',
  money: 'Paratë',
  issues: 'Problemet',
  material: 'Materiali',
  transport: 'Transporti',
  history: 'Lëvizjet e fundit',
  fazat: 'Fazat dhe përgjegjësit',
};

// The card-opened full screens and the profile tab each one is.
const SECTION_TAB: Partial<Record<OwnerSection, ProjectProfileTab>> = {
  material: 'material',
  transport: 'transport',
  history: 'history',
  fazat: 'fazat',
  field: 'field',
};

type QueryLike<T> = { data?: T; isError: boolean };

/** A query as a panel's feed; access is checked before fetching and showing. */
const feedOf = <T,>(query: QueryLike<T>, allowed: boolean): Feed<T> =>
  !allowed
    ? { state: 'off' }
    : query.isError
      ? { state: 'failed' }
      : query.data !== undefined
        ? { state: 'ok', data: query.data }
        : { state: 'pending' };

/** Paratë: the same as the profile's tab (Financa v2 when allowed). */
const MoneySection = ({ projectId }: { projectId: number }) => {
  const { data: status } = useFinanceStatus();
  return (
    <>
      {status?.enabled && status.can.viewProjectMoney ? (
        <ProjectMoneyV2
          projectId={projectId}
          fallback={<ProjectPaymentsSection />}
        />
      ) : (
        <ProjectPaymentsSection />
      )}
      <ProjectTransportMoney projectId={projectId} />
    </>
  );
};

/**
 * With a phase other than the current one picked, every tab shows only
 * what happened in it (useStageFilter, as on the profile): this says so.
 */
const StageNote = ({ onShowAll }: { onShowAll?: () => void }) => {
  const filter = useStageFilter();
  if (!filter.active) return null;
  return (
    <Callout
      tone='info'
      title={`Po shihni vetëm fazën «${filter.label}»`}
      action={
        onShowAll ? (
          <Button size='xs' variant='light' onClick={onShowAll}>
            Shfaq gjithçka
          </Button>
        ) : undefined
      }
    >
      {filter.periods.length > 0
        ? `Çfarë ndodhi gjatë kësaj faze: ${stagePeriodText(filter.periods)}.`
        : filter.loading
          ? 'Duke kërkuar kur ishte projekti në këtë fazë…'
          : 'Projekti ende nuk ka arritur në këtë fazë.'}
    </Callout>
  );
};

/** Terreni, as the profile's tab shows it when reached by its link. */
const FieldSection = ({ projectId }: { projectId: number }) => {
  const filter = useStageFilter();
  return (
    <>
      {filter.active ? (
        <StageFieldReports />
      ) : (
        <Panel
          title='Terreni'
          description='Fazat e punës në tokë, raportet nga terreni, harta dhe plani janë te Terreni.'
          compact
        >
          <Button
            component={Link}
            to={terreniProjectPath(projectId)}
            size='sm'
            className='self-start'
          >
            Hap Terrenin →
          </Button>
        </Panel>
      )}
      <ProjectReportsSection />
    </>
  );
};

/**
 * The owner's view of one project (OWNER_KARTELA, owners and admins).
 * The compact card (Kartela) first; «Përmbledhja» replaces it with the
 * eleven-panel overview, and «Kartela» brings it back. The strip's
 * sections open in place of either shell's main content. Every record,
 * permission and action is the app's own; nothing here moves the project.
 * Keyed by the project's id (ProjectPage), so another project starts clean.
 */
const OwnerProjectPage = () => {
  const { project, open } = useProjectActions();
  const [params] = useSearchParams();
  // A link's `?faza=` (the profile's phase picker) opens that phase.
  const [view, dispatch] = useReducer(ownerViewReducer, params, (p) => {
    const start = initialView(p.get('pamja'));
    const asked = PROJECT_STAGES.find((s) => s.stage === p.get('faza'));
    return start.shell === 'card' && asked
      ? { ...start, phase: asked.stage }
      : start;
  });
  const [warningsOpen, setWarningsOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const { canAssign } = useTaskAccess();

  const progress = useMemo(() => ownerProgress(project), [project]);
  const openIssues = project.issues.filter(
    (i) => i.status === IssueStatus.OPEN,
  ).length;

  // The phase on view: the picked one, else the project's own. It goes in
  // `?faza=` like the profile's picker, so every section shows only it.
  const shownStage = view.phase ?? project.stage;
  const stageView = useProjectStageView(project.stage);
  const { setStage } = stageView;
  useEffect(() => {
    if (stageView.stage !== shownStage) setStage(shownStage);
  }, [shownStage, stageView.stage, setStage]);
  // What the profile offers for that phase (same rules).
  const { tabs } = useProjectProfileTab(shownStage, project.id);
  const canOpen = (section: OwnerSection) => {
    const tab = SECTION_TAB[section];
    return !tab || tabs.some((t) => t.value === tab);
  };

  // The overview's sources load on its first opening, in parallel.
  const [load, setLoad] = useState(view.shell === 'overview');
  useEffect(() => {
    if (view.shell === 'overview') setLoad(true);
  }, [view.shell]);
  const transportMe = useTransportiMe();
  const transportOn = transportMe.on;
  const planAllowed = useFazatAccess(project.id).project;
  const planQ = useFazatPlan(project.id, load && planAllowed);
  const transportQ = useProjectTransport(project.id, load && transportOn);
  const financeQ = useProjectFinance(load ? project.id : null);
  const filesQ = useProjectFiles(project.id, load);
  const historyQ = useProjectHistory(project.id, load);

  const feeds = {
    plan: feedOf(planQ, planAllowed),
    // Until Transporti says whether it is on, the panel waits.
    transport: transportMe.isLoading
      ? ({ state: 'pending' } as const)
      : feedOf(transportQ, transportOn),
    finance: feedOf(financeQ, true),
    files: feedOf(filesQ, true),
    history: feedOf(historyQ, true),
  };

  const assignAllowed =
    canAssign &&
    project.outcome !== DealOutcome.LOST &&
    project.status !== ProjectStatus.DONE;

  // The strip: «Përmbledhja», «Hapat» (the phase's steps), then the tabs
  // the profile offers for the phase on view, filtered to it.
  const navItems: OwnerNavItem[] = [
    { key: 'summary', label: 'Përmbledhja', icon: IconLayoutDashboard },
    { key: 'steps', label: 'Hapat', icon: IconChecklist },
    ...tabs.map(({ value, label, icon }) => ({
      key: value,
      label,
      icon,
      badge:
        value === 'issues' && openIssues > 0
          ? {
              n: openIssues,
              tone: 'danger' as const,
              say: `${openIssues} të hapura`,
            }
          : null,
    })),
  ];
  const nav = (
    <OwnerNav
      items={navItems}
      active={activeNav(view)}
      pinned={view.shell === 'card'}
      onSelect={(key) => {
        if (key === 'summary') dispatch({ type: 'summary' });
        else if (key === 'steps') {
          dispatch({ type: 'phase', stage: shownStage });
        } else dispatch({ type: 'section', section: key as OwnerSection });
      }}
    />
  );

  const sectionBody = (section: OwnerSection): ReactNode => {
    if (!canOpen(section)) {
      return (
        <p className='opc-empty'>
          Kjo pjesë nuk është e disponueshme për këtë fazë.
        </p>
      );
    }
    switch (section) {
      case 'documents':
        return (
          <>
            {shownStage === ProjectStage.MATERIAL && (
              <ProjectMaterialDocsSection />
            )}
            <ProjectOffersSection />
            <ProjectDocumentsSection />
            <ProjectDeliveryNotes projectId={project.id} />
          </>
        );
      case 'money':
        return <MoneySection projectId={project.id} />;
      case 'issues':
        return (
          <>
            <ProjectIssuesSection />
            <ProjectWaitsSection />
          </>
        );
      case 'material':
        return (
          <>
            <ProjectSiteShipmentsSection />
            <ProjectMaterialSection />
          </>
        );
      case 'transport':
        return <ProjectTransportTab projectId={project.id} />;
      case 'history':
        return <ProjectHistorySection />;
      case 'fazat':
        return <FazatTab projectId={project.id} />;
      case 'field':
        return <FieldSection projectId={project.id} />;
      default:
        return null;
    }
  };

  const section = view.section && (
    <TabActionsSlot.Provider value={slot}>
      <OwnerSectionView
        title={SECTION_TITLE[view.section]}
        actions={<div ref={setSlot} className='opc-tab__actions' />}
      >
        <StageNote onShowAll={() => dispatch({ type: 'closePhase' })} />
        {sectionBody(view.section)}
      </OwnerSectionView>
    </TabActionsSlot.Provider>
  );

  const phases = (
    <OwnerPhases
      project={project}
      progress={progress}
      selected={view.phase}
      onSelect={(stage) => dispatch({ type: 'phase', stage })}
    />
  );

  return (
    <div className='opc-shell'>
      {view.shell === 'card' ? (
        <>
          <OwnerBanner project={project} progress={progress} />
          {section ? (
            // An open section keeps the phases in view above it.
            <>
              {phases}
              {section}
            </>
          ) : (
            <>
              {view.phase === null && (
                <OwnerFacts
                  project={project}
                  onOpenList={() =>
                    dispatch({ type: 'phase', stage: project.stage })
                  }
                  onOpenWarnings={() => setWarningsOpen(true)}
                />
              )}
              {phases}
            </>
          )}
          {!view.section && view.phase !== null && (
            <OwnerPhaseDetail
              project={project}
              progress={progress}
              stage={view.phase}
              onClose={() => dispatch({ type: 'closePhase' })}
            />
          )}
          {nav}
        </>
      ) : (
        <ExpandedShell
          title={project.title}
          overall={progress.overall === null ? null : progress.overallText}
          onCard={() => dispatch({ type: 'card' })}
          nav={nav}
          assign={
            assignAllowed ? (
              <button
                type='button'
                className='opc-btn'
                onClick={() => setAssignOpen(true)}
              >
                <IconPlus size={16} aria-hidden /> Jep detyrë
              </button>
            ) : null
          }
        >
          {section ?? (
            <OwnerProjectOverview
              project={project}
              {...feeds}
              canOpen={canOpen}
              onOpen={(s) => dispatch({ type: 'section', section: s })}
              onAddIssue={() => open({ kind: 'issue' })}
              now={new Date()}
            />
          )}
        </ExpandedShell>
      )}

      <OwnerWarnings
        project={project}
        opened={warningsOpen}
        onClose={() => setWarningsOpen(false)}
      />
      {assignAllowed && (
        <AssignTaskModal
          opened={assignOpen}
          onClose={() => setAssignOpen(false)}
          projectId={project.id}
        />
      )}
    </div>
  );
};

/** Përmbledhja's short header, the static strip and «+ Jep detyrë». */
const ExpandedShell = ({
  title,
  overall,
  onCard,
  nav,
  assign,
  children,
}: {
  title: string;
  overall: string | null;
  onCard: () => void;
  nav: ReactNode;
  assign: ReactNode;
  children: ReactNode;
}) => {
  const heading = useFocusOnMount<HTMLHeadingElement>('overview');
  return (
    <>
      <header className='opc-xhead'>
        <button type='button' className='opc-back' onClick={onCard}>
          <IconArrowLeft size={16} aria-hidden /> Kartela
        </button>
        <span className='opc-xhead__sep' aria-hidden />
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        {overall && (
          <span className='opc-pill' aria-label={`Progresi ${overall}`}>
            {overall}
          </span>
        )}
      </header>
      <div className='opc-xnav-wrap'>
        <div className='opc-xnav'>
          {nav}
          {assign}
        </div>
      </div>
      {children}
    </>
  );
};

export default OwnerProjectPage;
