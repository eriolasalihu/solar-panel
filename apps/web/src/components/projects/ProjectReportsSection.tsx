import { Box, Button } from '@mantine/core';
import { IconMessageReport } from '@tabler/icons-react';
import { useState } from 'react';
import { useDeleteProjectReport, useProjectReports } from '@/api/queries';
import { ConfirmModal, LoadState, Panel } from '@/components/common';
import { PROJECT_ACTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import {
  useProjectActions,
  useStageFilter,
  useStockPermissions,
} from '@/hooks';
import type { IProjectReport } from '@/interfaces';
import { ReportItem } from '@/components/projects';

/** "Raporte të shpejta" (a few words and photos), newest first. */
const ProjectReportsSection = () => {
  const { project, open } = useProjectActions();
  const { data = [], isLoading, isError } = useProjectReports(project.id);
  const stage = useStageFilter();
  const reports = data.filter((r) => stage.inStage(r.createdAt));
  const { userId, isAdmin } = useStockPermissions();
  const remove = useDeleteProjectReport();
  const [deleting, setDeleting] = useState<IProjectReport | null>(null);

  return (
    <Panel
      title='Raporte të shpejta'
      compact
      action={
        <Button
          size='sm'
          leftSection={<IconMessageReport size={16} aria-hidden />}
          onClick={() => open({ kind: 'report' })}
        >
          {PROJECT_ACTIONS.report}
        </Button>
      }
    >
      <LoadState
        loading={isLoading || stage.loading}
        error={isError ? PROJECT_LOAD_ERRORS.reports : null}
        empty={
          reports.length === 0 &&
          (stage.active
            ? stage.emptyText
            : 'Ende nuk ka raporte. Pas çdo dite pune shkruani çka u bë dhe shtoni foto.')
        }
      >
        <Box className='-my-3 divide-y divide-line'>
          {reports.map((report) => (
            <ReportItem
              key={report.id}
              report={report}
              onDelete={
                isAdmin || report.author?.id === userId
                  ? () => setDeleting(report)
                  : undefined
              }
            />
          ))}
        </Box>
      </LoadState>
      <ConfirmModal
        opened={Boolean(deleting)}
        title='Fshi raportin'
        submitLabel='Fshi'
        message='Të fshihet ky raport bashkë me fotot e tij? Mund ta rikthesh nga Koshi brenda 30 ditëve.'
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, { onSettled: () => setDeleting(null) })
        }
      />
    </Panel>
  );
};

export default ProjectReportsSection;
