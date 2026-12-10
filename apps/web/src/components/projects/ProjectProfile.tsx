import { Badge, Box, Button, Tabs, Text } from '@mantine/core';
import { useDisclosure, useIntersection } from '@mantine/hooks';
import { useState, type ComponentType } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Callout, cx, Panel, TabActionsSlot } from '@/components/common';
import {
  useProjectActions,
  useProjectProfileTab,
  useProjectStageView,
  useStageFilter,
  stagePeriodText,
} from '@/hooks';
import {
  IssueStatus,
  ProjectStage,
  type ProjectProfileTab,
} from '@/interfaces';
import ProjectMoneyV2 from '@/features/finance/components/ProjectMoneyV2';
import { useFinanceStatus } from '@/features/finance/queries';
import { FazatTab, ResponsibilityStrip } from '@/features/fazat/components';
import { terreniProjectPath } from '@/features/terreni/routes';
import {
  ProjectDeliveryNotes,
  ProjectTransportMoney,
  ProjectTransportTab,
} from '@/features/transporti/components';
import {
  NextStepButton,
  ProfileActionBar,
  ProjectAttention,
  ProjectDocumentsSection,
  ProjectHeader,
  ProjectHistorySection,
  ProjectIssuesSection,
  ProjectMaterialDocsSection,
  ProjectMaterialSection,
  ProjectOffersSection,
  ProjectPaymentsSection,
  ProjectReportsSection,
  ProjectSidePanel,
  ProjectSiteShipmentsSection,
  ProjectWaitsSection,
  StageFieldReports,
  StageStepper,
} from '@/components/projects';

/**
 * The Terreni tab opens the project's own Terreni page (the tab click
 * navigates); reached by its URL, it links there. With another stage
 * picked, that stage's field lines show instead.
 */
const FieldTab = () => {
  const { project } = useProjectActions();
  const stage = useStageFilter();
  return (
    <>
      {stage.active ? (
        <StageFieldReports />
      ) : (
        <Panel
          title='Terreni'
          description='Fazat e punës në tokë, raportet nga terreni, harta dhe plani janë te Terreni.'
          compact
        >
          <Button
            component={Link}
            to={terreniProjectPath(project.id)}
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

/** Stage 3 Materiali writes its material down here, above the papers. */
const DocumentsTab = () => {
  const stage = useStageFilter();
  const { project } = useProjectActions();
  return (
    <>
      {stage.stage === ProjectStage.MATERIAL && <ProjectMaterialDocsSection />}
      <ProjectOffersSection />
      <ProjectDocumentsSection />
      <ProjectDeliveryNotes projectId={project.id} />
    </>
  );
};

/**
 * Paratë. With Financa v2 on, and for a login that may see this project's
 * money (owners, Erza, its engineers), the project's cost and margin
 * (spec 8.12); otherwise the invoices list as before.
 */
const MoneyTab = () => {
  const { project } = useProjectActions();
  const { data: status } = useFinanceStatus();
  return (
    <>
      {status?.enabled && status.can.viewProjectMoney ? (
        <ProjectMoneyV2
          projectId={project.id}
          fallback={<ProjectPaymentsSection />}
        />
      ) : (
        <ProjectPaymentsSection />
      )}
      {/* L4 Financa: the transport cost shows in the project's Paratë. */}
      <ProjectTransportMoney projectId={project.id} />
    </>
  );
};

/** Transporti (behind TRANSPORTI_V1): everything about this project's transport. */
const TransportTab = () => {
  const { project } = useProjectActions();
  return <ProjectTransportTab projectId={project.id} />;
};

/** Fazat dhe përgjegjësit: the plan of the project's phases. */
const FazatTabContent = () => {
  const { project } = useProjectActions();
  return <FazatTab projectId={project.id} />;
};

const TAB_CONTENT: Record<ProjectProfileTab, ComponentType> = {
  fazat: FazatTabContent,
  field: FieldTab,
  material: () => (
    <>
      <ProjectSiteShipmentsSection />
      <ProjectMaterialSection />
    </>
  ),
  transport: () => <TransportTab />,
  documents: DocumentsTab,
  money: () => <MoneyTab />,
  issues: () => (
    <>
      <ProjectIssuesSection />
      <ProjectWaitsSection />
    </>
  ),
  history: () => <ProjectHistorySection />,
};

/**
 * A project's profile, laid out for room. On top a compact header: "←",
 * the title with its status, «Hapi i radhës» and "…", then the code,
 * client and place with the numbers as small pills, the 5 stages as a
 * thin bar (picking one shows only that stage everywhere) and, only when
 * the stage is late or something needs care, one thin line about it.
 * Under it the tabs (Dokumentet, Paratë, Problemet; from stage 3 also
 * Terreni, Materiali – not in 4–5 – and Historiku; the open one in
 * `?tab=`), which stick under the top bar while the page scrolls and then
 * also carry the project's name and «Hapi i radhës». The open tab takes
 * the full width: the next step, the warnings and the details open from
 * «Hapi i radhës» in a side panel. On a phone the two most used actions
 * stay at the bottom.
 */
const ProjectProfile = () => {
  const { project } = useProjectActions();
  const navigate = useNavigate();
  // The stage picked on the stage bar; every tab shows only that stage, and
  // stages 1–2 have fewer tabs (useProjectProfileTab).
  const stageView = useProjectStageView(project.stage);
  const { tabs, tab, setTab } = useProjectProfileTab(
    stageView.stage,
    project.id,
  );
  const stageFilter = useStageFilter();
  const [panelOpen, panel] = useDisclosure(false);
  // The open tab's own buttons sit on the tab bar's row (TabActions).
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);
  const openIssues = project.issues.filter(
    (i) => i.status === IssueStatus.OPEN,
  ).length;
  // Once the header has scrolled away the sticky tab bar also shows the
  // project's name and «Hapi i radhës».
  const { ref: headerEnd, entry } = useIntersection({
    rootMargin: '-80px 0px 0px 0px',
  });
  const stuck = entry
    ? !entry.isIntersecting && entry.boundingClientRect.top < 80
    : false;

  return (
    <Box className='pb-28 md:pb-0'>
      <TabActionsSlot.Provider value={actionsSlot}>
        <Tabs
          value={tab}
          onChange={(value) => {
            if (value === 'field') {
              void navigate(terreniProjectPath(project.id));
            } else if (value) setTab(value as ProjectProfileTab);
          }}
          // Only the open tab mounts, so each tab loads its data when opened.
          keepMounted={false}
        >
          <Box className='flex flex-col gap-3 pt-1'>
            <ProjectHeader
              onOpenPanel={panel.open}
              panelOpen={panelOpen}
              stageBar={
                <StageStepper
                  embedded
                  stage={project.stage}
                  selected={stageView.stage}
                  onSelect={stageView.setStage}
                />
              }
            />
            <ProjectAttention onOpen={panel.open} />
            {/* "Përgjegjësitë e tua": my phases and supplies here. */}
            <ResponsibilityStrip projectId={project.id} />
          </Box>
          <div ref={headerEnd} aria-hidden className='h-px' />

          {/* The tabs stick under the app's top bar. */}
          <Box
            className={cx(
              'sticky top-[var(--app-shell-header-offset,0px)] z-20 -mx-4 mt-2 px-4 py-2 transition-[background-color,box-shadow] md:-ml-6 md:-mr-5 md:pl-6 md:pr-5',
              stuck && 'bg-canvas shadow-[0_1px_0_rgb(var(--c-line))]',
            )}
          >
            <Box className='flex flex-wrap items-center gap-x-3 gap-y-2'>
              {stuck && (
                <Text
                  aria-hidden
                  className='hidden max-w-[240px] shrink-0 truncate text-sm font-semibold text-navy-fg lg:block'
                >
                  {project.title}
                </Text>
              )}
              <Tabs.List className='min-w-0'>
                {tabs.map(({ value, label, icon: TabIcon }) => (
                  <Tabs.Tab
                    key={value}
                    value={value}
                    leftSection={<TabIcon size={16} aria-hidden />}
                    rightSection={
                      value === 'issues' && openIssues > 0 ? (
                        <Badge
                          size='sm'
                          variant='light'
                          color='danger'
                          circle
                          aria-label={`${openIssues} të hapura`}
                        >
                          {openIssues}
                        </Badge>
                      ) : undefined
                    }
                  >
                    {label}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              {/* The open tab's own buttons (TabActions); on a narrow
                screen they wrap under the tabs. */}
              <div
                ref={setActionsSlot}
                className='ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2 empty:hidden'
              />
              {stuck && (
                <Box className='shrink-0'>
                  <NextStepButton
                    compact
                    onOpenPanel={panel.open}
                    panelOpen={panelOpen}
                  />
                </Box>
              )}
            </Box>
          </Box>

          <Box className='min-w-0'>
            {stageFilter.active && (
              <Callout
                tone='info'
                className='my-3'
                title={`Po shihni vetëm fazën «${stageFilter.label}»`}
                action={
                  <Button
                    size='xs'
                    variant='light'
                    onClick={stageFilter.showAll}
                  >
                    Shfaq gjithçka
                  </Button>
                }
              >
                {stageFilter.periods.length > 0
                  ? `Çfarë ndodhi në këtë tab gjatë kësaj faze: ${stagePeriodText(stageFilter.periods)}.`
                  : stageFilter.loading
                    ? 'Duke kërkuar kur ishte projekti në këtë fazë…'
                    : 'Projekti ende nuk ka arritur në këtë fazë.'}
              </Callout>
            )}
            {tabs.map(({ value }) => {
              const Content = TAB_CONTENT[value];
              return (
                <Tabs.Panel key={value} value={value} className='mt-2'>
                  <Box className='flex flex-col gap-4'>
                    <Content />
                  </Box>
                </Tabs.Panel>
              );
            })}
          </Box>
        </Tabs>
      </TabActionsSlot.Provider>
      <ProjectSidePanel opened={panelOpen} onClose={panel.close} />
      <ProfileActionBar />
    </Box>
  );
};

export default ProjectProfile;
