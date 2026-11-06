import { Box, Button, Text } from '@mantine/core';
import { IconAlertOctagon, IconArrowLeft, IconSend } from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useEngineerProject } from '@/api/queries';
import {
  Card,
  DpPageHeader,
  LoadState,
  PhotoDrafts,
  UploadProgress,
} from '@/components/common';
import {
  EngineerDamageModal,
  FieldActionButtons,
  NotePanel,
  ProjectPickerSheet,
  ProjectTasks,
  VoicePanel,
} from '@/components/engineer';
import {
  ENGINEER_BUTTON,
  ENGINEER_LOAD_ERRORS,
  ENGINEER_TEXT,
  PHASE_LABELS,
  REPORT_MAX_PHOTOS,
  STOCK_ACTIONS,
} from '@/config';
import {
  useFieldProject,
  useFieldReport,
  useIsMobile,
  useStockPermissions,
} from '@/hooks';
import { DamageLocation } from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';
import { pluralize } from '@/utils';

// "Raport i shpejtë" (Terreni): on site, for one project (today's, unless
// changed) — photos, a voice message or a note, the phase's checklist,
// then "Dërgo raportin". The phase-by-phase daily report is in the hub.
const EngineerFieldPage = () => {
  const isMobile = useIsMobile();
  const { projects, projectsLoading, projectsFailed, projectId, setProjectId } =
    useFieldProject();
  const { data: project, isLoading, isError } = useEngineerProject(projectId);
  const [picking, setPicking] = useState(false);
  const [reportingDamage, setReportingDamage] = useState(false);
  const { canRequest } = useStockPermissions();
  const report = useFieldReport(projectId);
  const { photos, voice } = report;

  const pick = (id: number) => {
    setProjectId(id);
    setPicking(false);
  };

  return (
    <>
      <Button
        component={Link}
        to={ROUTE_PATHS.ENGINEER_FIELD}
        size='md'
        mih={44}
        variant='subtle'
        className='-ml-3 mb-2'
        leftSection={<IconArrowLeft size={20} aria-hidden />}
        {...ENGINEER_BUTTON.inkText}
      >
        Terreni
      </Button>
      <DpPageHeader title='Raport i shpejtë' className='mb-6' />

      <Card
        muted
        padding='none'
        className='mb-4 flex min-h-[64px] items-center justify-between gap-3 py-2 pl-4 pr-2'
      >
        <Box className='min-w-0'>
          {project ? (
            <>
              <Text className='text-lg font-bold leading-snug text-navy-fg max-sm:text-base'>
                {project.name}
              </Text>
              <Text className='text-base text-secondary max-sm:text-sm'>
                {PHASE_LABELS[project.phase]}
              </Text>
            </>
          ) : (
            <Text className='text-lg font-semibold text-default'>
              {ENGINEER_TEXT.pickProject}
            </Text>
          )}
        </Box>
        <Button
          size={isMobile ? 'sm' : 'md'}
          mih={44}
          variant='subtle'
          className='shrink-0'
          onClick={() => setPicking(true)}
          {...ENGINEER_BUTTON.inkText}
        >
          {project ? 'Ndrysho' : 'Zgjidh'}
        </Button>
      </Card>

      {projectId === null && (
        <LoadState
          loading={projectsLoading}
          error={projectsFailed ? ENGINEER_LOAD_ERRORS.projects : null}
          empty={null}
          rows={2}
        >
          {null}
        </LoadState>
      )}
      {projectId !== null && (
        <LoadState
          loading={isLoading}
          error={isError ? ENGINEER_LOAD_ERRORS.project : null}
          empty={null}
          rows={4}
        >
          {project && (
            <Box className='flex flex-col gap-4'>
              <FieldActionButtons
                onPhotos={(files) => void photos.add(files)}
                photoCount={photos.photos.length}
                photosBusy={photos.preparing}
                photosFull={photos.full}
                voiceOpen={report.panel === 'voice'}
                hasVoice={voice.url !== null}
                onVoice={() => report.togglePanel('voice')}
                noteOpen={report.panel === 'note'}
                hasNote={report.note.trim() !== ''}
                onNote={() => report.togglePanel('note')}
              />
              {photos.photos.length > 0 && (
                <PhotoDrafts photos={photos.photos} onRemove={photos.remove} />
              )}
              {photos.skipped > 0 && (
                <Text className='text-base text-warning-fg'>
                  {pluralize(
                    photos.skipped,
                    'foto nuk u shtua',
                    'foto nuk u shtuan',
                  )}
                  : deri në {REPORT_MAX_PHOTOS} për raport.
                </Text>
              )}
              {report.panel === 'voice' && (
                <VoicePanel
                  voice={voice}
                  onUseKeyboard={() => report.togglePanel('note')}
                />
              )}
              {report.panel === 'note' && (
                <NotePanel value={report.note} onChange={report.setNote} />
              )}

              {!project.finished && (
                <ProjectTasks project={project} variant='checklist' />
              )}

              <Button
                size={isMobile ? 'md' : 'xl'}
                fullWidth
                mt='md'
                leftSection={<IconSend size={isMobile ? 18 : 24} aria-hidden />}
                disabled={report.empty || photos.preparing || voice.recording}
                aria-describedby={
                  report.empty ? 'report-empty-hint' : undefined
                }
                loading={report.sending}
                onClick={report.send}
                {...ENGINEER_BUTTON.ink}
              >
                Dërgo raportin
              </Button>
              <UploadProgress percent={report.progress} />
              {report.empty && (
                <Text
                  id='report-empty-hint'
                  className='-mt-2 text-center text-base text-secondary max-sm:text-sm'
                >
                  {ENGINEER_TEXT.reportEmpty}
                </Text>
              )}

              {canRequest && (
                <Box className='mt-4 border-t border-line pt-4'>
                  <Text className='mb-2 text-base text-secondary max-sm:text-sm'>
                    Gjete diçka të thyer ose të dëmtuar në objekt?
                  </Text>
                  <Button
                    size={isMobile ? 'md' : 'lg'}
                    fullWidth
                    variant='default'
                    leftSection={
                      <IconAlertOctagon size={isMobile ? 18 : 22} aria-hidden />
                    }
                    onClick={() => setReportingDamage(true)}
                  >
                    {STOCK_ACTIONS.reportDamage}
                  </Button>
                </Box>
              )}
            </Box>
          )}
        </LoadState>
      )}

      <EngineerDamageModal
        opened={reportingDamage}
        onClose={() => setReportingDamage(false)}
        projectId={projectId ?? undefined}
        location={DamageLocation.SITE}
      />
      <ProjectPickerSheet
        opened={picking}
        onClose={() => setPicking(false)}
        projects={projects}
        currentId={projectId}
        onPick={pick}
      />
    </>
  );
};

export default EngineerFieldPage;
