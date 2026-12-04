import { Badge, Box, Button, Tabs } from '@mantine/core';
import type { ComponentType } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Callout, Panel } from '@/components/common';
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
import { terreniProjectPath } from '@/features/terreni/routes';
import {
  ProjectDeliveryNotes,
  ProjectTransportMoney,
  ProjectTransportTab,
} from '@/features/transporti/components';
import {
  AlertList,
  NextStepCard,
  ProfileActionBar,
  ProjectDetailsSection,
  ProjectDocumentsSection,
  ProjectFigures,
  ProjectHeader,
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

const TAB_CONTENT: Record<ProjectProfileTab, ComponentType> = {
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
 * A project's profile. A band on top: "← Projektet", the title with
 * its status and "…", the code/client/place line, five number tiles, the
 * 5 stages (picking one shows only that stage everywhere). Under it, on
 * the left, the tabs (Dokumentet, Paratë,
 * Problemet; from stage 3 also Terreni, Materiali – not in 4–5 – and
 * Historiku; the open one in `?tab=`) and the open tab. Terreni opens the
 * project's own field page (Inxhinieri > Terreni). On the right a sticky
 * side column: the next step, the
 * warnings and the project's details. On a phone it is one column with
 * the side column first, so the next step is in view, and the two most
 * used actions stay at the bottom.
 */
const ProjectProfile = () => {
  const { project } = useProjectActions();
  const navigate = useNavigate();
  // The stage picked on the stepper; every tab shows only that stage, and
  // stages 1–2 have fewer tabs (useProjectProfileTab).
  const stageView = useProjectStageView(project.stage);
  const { tabs, tab, setTab } = useProjectProfileTab(stageView.stage);
  const stageFilter = useStageFilter();
  const openIssues = project.issues.filter(
    (i) => i.status === IssueStatus.OPEN,
  ).length;

  return (
    <Box className='pb-28 md:pb-0'>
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
        <Box className='-mx-4 -mt-4 mb-4 px-4 pt-4 lg:-mx-5 lg:-mt-6 lg:mb-5 lg:px-5 lg:pt-5'>
          <ProjectHeader />
          <Box mt='md'>
            <ProjectFigures />
          </Box>
          <Box mt='md'>
            <StageStepper
              stage={project.stage}
              selected={stageView.stage}
              onSelect={stageView.setStage}
            />
          </Box>
        </Box>

        <Box className='grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]'>
          {/* Not on a phone (only the tabs there). On a tablet it comes
              before the tab; on a wide screen it moves to the right
              column. A side column taller than the screen scrolls on its
              own (the -m/p keep the cards' rings from being clipped). */}
          <Box
            component='aside'
            aria-label='Hapi i radhës dhe të dhënat'
            className='flex min-w-0 flex-col gap-4 [&>*]:shrink-0 max-sm:hidden lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1 lg:-m-1 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:p-1 lg:[scrollbar-width:thin]'
          >
            <NextStepCard />
            {project.alerts.length > 0 && (
              <Panel title={`Kujdes (${project.alerts.length})`} compact>
                <AlertList alerts={project.alerts} compact />
              </Panel>
            )}
            <ProjectDetailsSection />
          </Box>

          <Box className='min-w-0 lg:col-start-1 lg:row-start-1'>
            <Tabs.List>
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
            {stageFilter.active && (
              <Callout
                tone='info'
                className='my-4'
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
                <Tabs.Panel key={value} value={value} className='mt-4'>
                  <Box className='flex flex-col gap-4'>
                    <Content />
                  </Box>
                </Tabs.Panel>
              );
            })}
          </Box>
        </Box>
      </Tabs>
      <ProfileActionBar />
    </Box>
  );
};

export default ProjectProfile;
