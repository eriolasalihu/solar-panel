import { Box, Button, Skeleton, Tabs } from '@mantine/core';
import {
  IconArrowLeft,
  IconCalendar,
  IconClipboardText,
  IconList,
  IconMap,
  IconPlayerPlay,
  IconStack2,
} from '@tabler/icons-react';
import { isAxiosError } from 'axios';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Callout, EmptyState, PageCrumbs, Sheet } from '@/components/common';
import { useIsWide } from '@/hooks';
import {
  Banner,
  BlueprintTab,
  HartaTab,
  NoPhasesNotice,
  PhaseRail,
  PhaseTab,
  PlaniTab,
  ProjectHeaderCard,
  RaportetTab,
  reportablePhasesOf,
  ReportForm,
  ReportFormV2,
  ReviewPanel,
  RoofStartModal,
  StepDetailModal,
  TCard,
  useProjectView,
} from '@/features/terreni/components';
import { createTerreniApi } from '@/features/terreni/api';
import {
  useHarta,
  useInstantiate,
  useFormUnits,
  useTerreniEvents,
  useTerreniMe,
  useTerreniProject,
  useTerreniReport,
  useTerreniTemplate,
} from '@/features/terreni/queries';
import { TERRENI_PATHS, type TerreniTab } from '../routes';
import {
  isRoofTemplate,
  type ReportView,
  type StepView,
} from '@/features/terreni/shared';
import { Sketch, SketchTemplateContext } from '@/features/terreni/sketches';
import TerreniClosed from './TerreniClosed';
import '../terreni.css';

const LOAD_ERROR = 'Të dhënat e projektit nuk u ngarkuan. Provoni përsëri.';

const TABS: { value: TerreniTab; label: string; icon: typeof IconList }[] = [
  { value: 'faza', label: 'Faza', icon: IconList },
  { value: 'harta', label: 'Harta', icon: IconMap },
  { value: 'plani', label: 'Plani', icon: IconCalendar },
  { value: 'raportet', label: 'Raportet', icon: IconClipboardText },
  { value: 'blueprint', label: 'Fazat e punës', icon: IconStack2 },
];

const PageSkeleton = () => (
  <div
    className='flex flex-col gap-[18px]'
    aria-busy='true'
    aria-label='Duke u ngarkuar'
  >
    <Skeleton height={250} radius={18} />
    <div className='grid gap-[18px] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]'>
      <Skeleton height={620} radius={18} className='max-lg:!h-[140px]' />
      <div className='flex flex-col gap-4'>
        <Skeleton height={50} width={420} radius={999} className='max-w-full' />
        <Skeleton height={260} radius={18} />
        <Skeleton height={220} radius={18} />
        <Skeleton height={320} radius={18} />
      </div>
    </div>
  </div>
);

/**
 * One ground project at '/terreni/:projectId': the band on top, the
 * phase rail on the left and the working panel (Faza / Harta / Plani /
 * Raportet / Fazat e punës) on the right. Live. The sub-step modal, the
 * report sheet ('/raporto/:phaseCode') and the report panel open over it.
 */
const TerreniProjectPage = () => {
  const { live } = useTerreniEvents();
  const me = useTerreniMe();
  const wide = useIsWide();
  const [search, setSearch] = useSearchParams();
  const projectId = Number(useProjectView(undefined).projectId);
  const detail = useTerreniProject(projectId || null);
  // The project's own template: the blueprint's, else its mount type's.
  const templateCode =
    detail.data?.blueprint?.templateCode ??
    detail.data?.project.templateCode ??
    null;
  const isRoof = isRoofTemplate(templateCode);
  const template = useTerreniTemplate(
    !me.closed && (detail.isSuccess || detail.isError),
    isRoof ? templateCode : null,
  );
  const [startingRoof, setStartingRoof] = useState(false);
  const view = useProjectView(detail.data);
  const [paraOpen, setParaOpen] = useState<boolean | null>(null);
  const [step, setStep] = useState<StepView | null>(null);
  const [openReport, setOpenReport] = useState<ReportView | null>(null);
  // The phase picked in the report form v2: the sheet's title (canvas p. 5).
  const [formPhase, setFormPhase] = useState<string | null>(null);
  const linkedId = search.get('report');
  const linked = useTerreniReport(openReport ? null : linkedId);
  const harta = useHarta(
    projectId || null,
    Boolean(detail.data?.blueprint) &&
      (view.tab === 'harta' || view.reporting !== null),
  );
  const instantiate = useInstantiate(projectId);

  const data = detail.data;
  const phase = data?.phases.find((p) => p.code === view.phaseCode) ?? null;
  // Raporti v2: the new form on ground projects (roofs keep theirs).
  const formV2 = Boolean(me.data?.raportiV2) && Boolean(data) && !isRoof;
  const formUnits = useFormUnits(
    data?.project.id ?? null,
    formV2 && view.reporting !== null,
  );
  const notFound =
    detail.isError &&
    isAxiosError(detail.error) &&
    detail.error.response?.status === 404;
  const forbidden =
    detail.isError &&
    isAxiosError(detail.error) &&
    detail.error.response?.status === 403;

  const closeLinked = () => {
    setOpenReport(null);
    if (linkedId) {
      setSearch(
        (prev) => {
          const copy = new URLSearchParams(prev);
          copy.delete('report');
          return copy;
        },
        { replace: true },
      );
    }
  };

  const back = (
    <Button
      component={Link}
      to={TERRENI_PATHS.LIST}
      variant='subtle'
      color='neutral'
      size='sm'
      className='-ml-2 self-start font-semibold text-default'
      leftSection={<IconArrowLeft size={18} aria-hidden />}
    >
      Terreni
    </Button>
  );

  if (me.closed) {
    return (
      <Box className='flex flex-col gap-4'>
        {back}
        <TerreniClosed />
      </Box>
    );
  }

  if (!view.valid || notFound) {
    return (
      <Box className='flex flex-col gap-4'>
        {back}
        <EmptyState title='Ky projekt nuk ekziston.'>
          Kthehu te Terreni dhe zgjidh një tjetër.
        </EmptyState>
      </Box>
    );
  }

  if (detail.isLoading || (!data && !detail.isError)) {
    return (
      <Box className='flex flex-col gap-4'>
        {back}
        <PageSkeleton />
      </Box>
    );
  }

  if (!data) {
    return (
      <Box className='flex flex-col gap-4'>
        {back}
        <Callout tone='danger' role='alert'>
          {forbidden ? 'Nuk keni qasje në këtë projekt.' : LOAD_ERROR}
        </Callout>
      </Box>
    );
  }

  // A project without phases for its type, or one whose phases were never
  // opened (ground: one click; roof: the fields and strings first).
  const available =
    data.project.phasesAvailable ?? data.project.mountType === 'TOKE';
  if (!data.blueprint || !data.progress || !available) {
    const ground = available && !isRoof;
    return (
      <Box className='flex flex-col gap-4'>
        {/* In the dark top bar: «Terreni › Hotel, Deçan». */}
        <PageCrumbs
          items={[
            { label: 'Terreni', to: TERRENI_PATHS.LIST },
            { label: data.project.title },
          ]}
        />
        <ProjectHeaderCard
          backTo={TERRENI_PATHS.LIST}
          detail={
            available ? data : { ...data, blueprint: null, progress: null }
          }
          live={live}
        />
        {available && isRoof ? (
          <>
            <EmptyState
              icon={IconPlayerPlay}
              title='Fazat e punës në kulm nuk janë hapur ende për këtë projekt.'
              action={
                me.capabilities.manage ? (
                  <Button
                    onClick={() => setStartingRoof(true)}
                    leftSection={<IconPlayerPlay size={16} aria-hidden />}
                  >
                    Fillo fazat e punës
                  </Button>
                ) : undefined
              }
            >
              Inxhinieri i hap me “Fillo fazat e punës”: 13 fazat, nënfazat dhe
              kontrollet e blueprint-it për kulme, me fushat dhe stringjet e
              kulmit.
            </EmptyState>
            <RoofStartModal
              opened={startingRoof}
              onClose={() => setStartingRoof(false)}
              loading={instantiate.isPending}
              onSubmit={(input) =>
                instantiate.mutate(input, {
                  onSuccess: () => setStartingRoof(false),
                })
              }
            />
          </>
        ) : ground ? (
          <EmptyState
            icon={IconPlayerPlay}
            title='Fazat e punës në tokë nuk janë hapur ende për këtë projekt.'
            action={
              me.capabilities.manage ? (
                <Button
                  loading={instantiate.isPending}
                  onClick={() => instantiate.mutate({})}
                  leftSection={<IconPlayerPlay size={16} aria-hidden />}
                >
                  Fillo fazat e punës
                </Button>
              ) : undefined
            }
          >
            Inxhinieri i hap me “Fillo fazat e punës”: 19 fazat, nënfazat dhe
            kontrollet e blueprint-it, sasitë vendosen te Plani.
          </EmptyState>
        ) : (
          <TCard className='flex flex-col items-center gap-4 py-8 text-center'>
            <div className='w-40'>
              <Sketch id='P1.3' template='toke-v1' className='tr-sketch' />
            </div>
            <NoPhasesNotice
              notice={data.project.notice}
              className='max-w-xl text-left'
            />
          </TCard>
        )}
      </Box>
    );
  }

  const reportPhases = reportablePhasesOf(data, harta.data);
  const reporting = view.reporting;
  const reporterLabel = me.data ? `${me.data.user.fullName} · ACE` : '';
  const shownReport = openReport ?? (linkedId ? (linked.data ?? null) : null);

  const pickedPhase = data.phases.find(
    (p) => p.code === (formPhase ?? reporting),
  );
  const formPhaseTitle = pickedPhase
    ? `${pickedPhase.nr} ${pickedPhase.shortTitle}`
    : 'Raport nga terreni';

  return (
    <SketchTemplateContext.Provider value={templateCode ?? undefined}>
      <Box className='flex flex-col gap-4'>
        {/* In the dark top bar: «Terreni › Hotel, Deçan». */}
        <PageCrumbs
          items={[
            { label: 'Terreni', to: TERRENI_PATHS.LIST },
            { label: data.project.title },
          ]}
        />
        <ProjectHeaderCard
          backTo={TERRENI_PATHS.LIST}
          detail={data}
          live={live}
        />

        <div className='grid items-start gap-[18px] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]'>
          <PhaseRail
            phases={data.phases}
            progress={data.progress}
            gate={data.blueprint.gate}
            activeCode={view.phaseCode}
            onPick={(code) => {
              view.setPhase(code);
              setParaOpen((open) =>
                data.phases.find((p) => p.code === code)?.section === 'para'
                  ? true
                  : open,
              );
            }}
            paraOpen={paraOpen}
            onTogglePara={() =>
              setParaOpen((open) => {
                const allDone =
                  data.progress!.paraDone === data.progress!.paraTotal;
                const current = open ?? (!allDone || phase?.section === 'para');
                return !current;
              })
            }
            strip={!wide}
          />

          <Tabs
            value={view.tab}
            onChange={(value) => value && view.setTab(value as TerreniTab)}
            keepMounted={false}
            variant='pills'
            className='flex min-w-0 flex-col gap-4'
            classNames={{
              list: 'w-fit max-w-full flex-nowrap gap-1 overflow-x-auto rounded-[16px] bg-surface p-1.5 shadow-card ring-1 ring-line/80 [scrollbar-width:none]',
              tab: 'h-9 shrink-0 rounded-xl px-3.5 text-sm font-semibold text-secondary hover:bg-surface-hover data-[active]:!bg-navy data-[active]:!text-on-navy',
            }}
          >
            <Tabs.List>
              {TABS.map(({ value, label, icon: TabIcon }) => (
                <Tabs.Tab
                  key={value}
                  value={value}
                  leftSection={<TabIcon size={15} aria-hidden />}
                >
                  {value === 'raportet'
                    ? `${label} (${data.reportsCount})`
                    : label}
                </Tabs.Tab>
              ))}
            </Tabs.List>

            <Tabs.Panel value='faza'>
              {phase && (
                <PhaseTab
                  detail={data}
                  phase={phase}
                  capabilities={me.capabilities}
                  onPick={(code) => view.setPhase(code)}
                  onOpenStep={setStep}
                  onReport={view.openReport}
                  onAllReports={() => view.setTab('raportet')}
                  onOpenReport={setOpenReport}
                />
              )}
            </Tabs.Panel>
            <Tabs.Panel value='harta'>
              {phase && (
                <HartaTab
                  phase={phase}
                  harta={harta.data}
                  loading={harta.isLoading}
                />
              )}
            </Tabs.Panel>
            <Tabs.Panel value='plani'>
              <PlaniTab
                detail={data}
                template={template.data}
                capabilities={me.capabilities}
                onPick={(code) => view.setPhase(code, true)}
              />
            </Tabs.Panel>
            <Tabs.Panel value='raportet'>
              <RaportetTab
                detail={data}
                capabilities={me.capabilities}
                onReport={() =>
                  reportPhases[0] &&
                  view.openReport(
                    view.phaseCode &&
                      reportPhases.some((p) => p.phase.code === view.phaseCode)
                      ? view.phaseCode
                      : reportPhases[0].phase.code,
                  )
                }
                onOpen={setOpenReport}
              />
            </Tabs.Panel>
            <Tabs.Panel value='blueprint'>
              {template.data ? (
                <BlueprintTab
                  template={template.data}
                  detail={data}
                  onPick={(code) => view.setPhase(code, true)}
                />
              ) : (
                <Skeleton height={400} radius={18} />
              )}
            </Tabs.Panel>
          </Tabs>
        </div>

        {phase && (
          <StepDetailModal
            projectId={data.project.id}
            phase={phase}
            step={step}
            capabilities={me.capabilities}
            onClose={() => setStep(null)}
            onReport={(code) => {
              setStep(null);
              view.openReport(code);
            }}
          />
        )}

        <Sheet
          opened={reporting !== null}
          onClose={view.closeReport}
          eyebrow={formV2 ? `Raport nga terreni · ${data.project.title}` : null}
          title={
            formV2
              ? formPhaseTitle
              : reporting
                ? `Raporto për fazën ${data.phases.find((p) => p.code === reporting)?.nr ?? ''} — ${data.phases.find((p) => p.code === reporting)?.shortTitle ?? ''}`
                : 'Raport nga terreni'
          }
          size={formV2 ? '780px' : 'lg'}
        >
          {reporting !== null &&
            (reportPhases.length && formV2 ? (
              formUnits.isLoading ? (
                <Skeleton height={420} radius={18} />
              ) : (
                <ReportFormV2
                  key={reporting}
                  scope={{ kind: 'project', projectId: data.project.id }}
                  projectTitle={data.project.title}
                  phases={reportPhases}
                  units={formUnits.data}
                  initialPhase={reporting}
                  onPhase={setFormPhase}
                  today={data.today}
                  check={(input) =>
                    createTerreniApi().checkReport(data.project.id, input)
                  }
                  onDone={view.closeReport}
                  onCancel={view.closeReport}
                />
              )
            ) : reportPhases.length ? (
              <ReportForm
                key={reporting}
                scope={{ kind: 'project', projectId: data.project.id }}
                projectTitle={data.project.title}
                phases={reportPhases}
                initialPhase={reporting}
                today={data.today}
                reporterLabel={reporterLabel}
                check={(input) =>
                  createTerreniApi().checkReport(data.project.id, input)
                }
                onDone={view.closeReport}
                onCancel={view.closeReport}
              />
            ) : (
              <Banner tone='info'>
                {data.progress.gateOpen
                  ? 'Asnjë fazë në terren nuk pranon raporte tani.'
                  : (data.blueprint.gate?.textClosed ??
                    'Porta e terrenit është e mbyllur — puna në terren fillon pas porosisë (6) dhe piketimit (7).')}
              </Banner>
            ))}
        </Sheet>

        <ReviewPanel
          report={shownReport}
          loading={Boolean(linkedId) && !openReport && linked.isLoading}
          capabilities={me.capabilities}
          onClose={closeLinked}
        />
      </Box>
    </SketchTemplateContext.Provider>
  );
};

export default TerreniProjectPage;
