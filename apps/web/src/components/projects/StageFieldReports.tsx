import { Box, Text } from '@mantine/core';
import { LoadState, Panel } from '@/components/common';
import { PROJECT_LOAD_ERRORS, TONE_TEXT_CLASSES } from '@/config';
import { useStageFilter } from '@/hooks';
import { formatDayLabel } from '@/utils';

/**
 * Terreni with an earlier (or later) stage picked: the engineers' field
 * reports from while the project was in it, in place of today's field
 * progress.
 */
const StageFieldReports = () => {
  const stage = useStageFilter();
  const lines =
    stage.summary?.sections.field.filter((l) => l.source === 'FIELD_REPORT') ??
    [];

  return (
    <Panel title='Puna në terren' compact>
      <LoadState
        loading={stage.loading}
        error={stage.failed ? PROJECT_LOAD_ERRORS.stageSummary : null}
        empty={lines.length === 0 && stage.emptyText}
      >
        <Box component='ul' className='divide-y divide-line'>
          {lines.map((line, i) => (
            <Box
              component='li'
              key={`${line.date}-${i}`}
              className='flex flex-col py-2'
            >
              <Text className='break-words text-sm text-default'>
                {line.text}
              </Text>
              <Text className='text-xs text-secondary'>
                {formatDayLabel(line.date)}
                {line.person ? ` · ${line.person.fullName}` : ''}
                {line.detail && (
                  <>
                    {' · '}
                    <span
                      className={
                        line.tone ? TONE_TEXT_CLASSES[line.tone] : undefined
                      }
                    >
                      {line.detail}
                    </span>
                  </>
                )}
              </Text>
            </Box>
          ))}
        </Box>
      </LoadState>
    </Panel>
  );
};

export default StageFieldReports;
