import { IconHistory } from '@tabler/icons-react';
import { useProjectHistory } from '@/api/queries';
import {
  HistoryTimeline,
  LoadState,
  Panel,
  PersonAvatar,
} from '@/components/common';
import { HISTORY_SHOWN, PROJECT_LOAD_ERRORS } from '@/config';
import { useProjectActions, useStageFilter } from '@/hooks';
import { formatDayLabel } from '@/utils';

/**
 * "Historiku": what happened on the project, newest first, on the shared
 * history timeline (the person's avatar on the line); the first 10, then
 * all.
 */
const ProjectHistorySection = () => {
  const { project } = useProjectActions();
  const { data = [], isLoading, isError } = useProjectHistory(project.id);
  const stage = useStageFilter();
  const entries = data.filter((e) => stage.inStage(e.date));

  return (
    <Panel title='Historiku' compact>
      <LoadState
        loading={isLoading || stage.loading}
        error={isError ? PROJECT_LOAD_ERRORS.history : null}
        empty={
          entries.length === 0 &&
          (stage.active ? stage.emptyText : 'Ende nuk ka ndodhur asgjë.')
        }
      >
        <HistoryTimeline
          compact
          fold={HISTORY_SHOWN}
          items={entries.map((entry, i) => ({
            key: `${entry.date}-${i}`,
            date: entry.date,
            icon: IconHistory,
            media: entry.person ? (
              <PersonAvatar person={entry.person} size={32} />
            ) : undefined,
            title: entry.text,
            subtitle: entry.person?.fullName,
            dateLabel: formatDayLabel(entry.date, { time: true }),
          }))}
        />
      </LoadState>
    </Panel>
  );
};

export default ProjectHistorySection;
