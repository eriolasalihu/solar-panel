import { Accordion, Box, Button, Text } from '@mantine/core';
import {
  IconCalendarEvent,
  IconCash,
  IconDownload,
  IconFileText,
  IconHistory,
  IconMapPin,
  IconPackage,
  IconTool,
  type Icon,
} from '@tabler/icons-react';
import { useDownloadStagePdf, useStageSummary } from '@/api/queries';
import { LoadState, Panel } from '@/components/common';
import { PROJECT_LOAD_ERRORS, STAGE_BY_KEY, TONE_TEXT_CLASSES } from '@/config';
import {
  stagePeriodText,
  useProjectActions,
  useProjectStageView,
} from '@/hooks';
import type {
  IStageLine,
  StageSummarySection as SectionKey,
} from '@/interfaces';
import { formatDayLabel } from '@/utils';

// In the order of the profile's tabs; the history last, folded.
const SECTIONS: { key: SectionKey; label: string; icon: Icon }[] = [
  { key: 'field', label: 'Terreni', icon: IconMapPin },
  { key: 'material', label: 'Materiali', icon: IconPackage },
  { key: 'documents', label: 'Dokumentet', icon: IconFileText },
  { key: 'money', label: 'Paratë', icon: IconCash },
  { key: 'issues', label: 'Problemet', icon: IconTool },
  { key: 'plan', label: 'Plani', icon: IconCalendarEvent },
];

/** A day-only date ('yyyy-MM-dd') has no time worth showing. */
const when = (date: string) =>
  formatDayLabel(date, { time: date.includes('T') });

const Line = ({ line }: { line: IStageLine }) => (
  <Box component='li' className='flex flex-col py-1.5'>
    <Text className='break-words text-sm text-default'>{line.text}</Text>
    <Text className='text-xs text-secondary'>
      {when(line.date)}
      {line.person ? ` · ${line.person.fullName}` : ''}
      {line.detail && (
        <>
          {' · '}
          <span className={line.tone ? TONE_TEXT_CLASSES[line.tone] : ''}>
            {line.detail}
          </span>
        </>
      )}
    </Text>
  </Box>
);

/**
 * "Çfarë ndodhi gjatë fazës": for the stage picked on the stepper, what
 * happened in every other tab while the project was in it (field reports,
 * material, documents, money, problems, the plan), then its full history
 * folded, and "Shkarko PDF" with all of it plus the checklist and notes.
 * A stage the project hasn't reached says so.
 */
const StageSummarySection = () => {
  const { project } = useProjectActions();
  const { stage } = useProjectStageView(project.stage);
  const { data, isLoading, isError } = useStageSummary(project.id, stage);
  const label = STAGE_BY_KEY[stage].label;
  const filled = SECTIONS.filter(
    (s) => (data?.sections[s.key].length ?? 0) > 0,
  );
  const quiet = SECTIONS.filter((s) => !filled.includes(s));
  const history = data?.sections.history ?? [];
  const pdf = useDownloadStagePdf();

  return (
    <Panel
      title={`Çfarë ndodhi gjatë fazës «${label}»`}
      description={
        data && data.periods.length > 0
          ? stagePeriodText(data.periods)
          : undefined
      }
      action={
        <Button
          size='sm'
          variant='light'
          leftSection={<IconDownload size={16} aria-hidden />}
          loading={pdf.isPending}
          onClick={() => pdf.mutate({ projectId: project.id, stage })}
        >
          Shkarko PDF
        </Button>
      }
      compact
    >
      <LoadState
        loading={isLoading}
        error={isError ? PROJECT_LOAD_ERRORS.stageSummary : null}
        empty={
          data?.periods.length === 0 &&
          'Projekti ende nuk ka arritur në këtë fazë.'
        }
      >
        {filled.length === 0 ? (
          <Text className='text-sm text-secondary'>
            Asgjë nga terreni, materiali, dokumentet, paratë apo problemet gjatë
            kësaj faze.
          </Text>
        ) : (
          <Box className='flex flex-col gap-4'>
            {filled.map(({ key, label: sectionLabel, icon: SectionIcon }) => (
              <Box component='section' key={key} aria-label={sectionLabel}>
                <Text className='flex items-center gap-1.5 text-sm font-semibold text-default'>
                  <SectionIcon
                    size={16}
                    aria-hidden
                    className='text-secondary'
                  />
                  {sectionLabel}
                  <span className='font-normal text-secondary'>
                    ({data!.sections[key].length})
                  </span>
                </Text>
                <Box component='ul' className='ml-[22px] divide-y divide-line'>
                  {data!.sections[key].map((line, i) => (
                    <Line key={`${line.date}-${i}`} line={line} />
                  ))}
                </Box>
              </Box>
            ))}
            {quiet.length > 0 && (
              <Text className='text-xs text-secondary'>
                Asgjë te: {quiet.map((s) => s.label).join(', ')}.
              </Text>
            )}
          </Box>
        )}
        {history.length > 0 && (
          <Accordion variant='separated' radius='md' mt='md' chevronSize={18}>
            <Accordion.Item value='history'>
              <Accordion.Control
                className='min-h-[40px] text-sm font-semibold'
                icon={<IconHistory size={16} aria-hidden />}
              >
                Historiku i fazës ({history.length})
              </Accordion.Control>
              <Accordion.Panel>
                <Box component='ul' className='divide-y divide-line'>
                  {history.map((line, i) => (
                    <Line key={`${line.date}-${i}`} line={line} />
                  ))}
                </Box>
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        )}
      </LoadState>
    </Panel>
  );
};

export default StageSummarySection;
