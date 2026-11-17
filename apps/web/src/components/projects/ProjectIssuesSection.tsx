import { Box, Button } from '@mantine/core';
import { IconAlertTriangle, IconCheck } from '@tabler/icons-react';
import { LoadState, Panel } from '@/components/common';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions, useStageFilter } from '@/hooks';
import { IssueStatus } from '@/interfaces';
import { IssueRow } from '@/components/projects';

/** "Problemet": open ones first; "Zgjidhe" asks how it was solved. */
const ProjectIssuesSection = () => {
  const { project, open } = useProjectActions();
  const stage = useStageFilter();
  const issues = project.issues.filter((i) =>
    stage.inStage(i.createdAt, i.resolvedAt),
  );
  return (
    <Panel
      title='Problemet'
      compact
      action={
        <Button
          size='sm'
          variant='light'
          color='danger'
          leftSection={<IconAlertTriangle size={16} aria-hidden />}
          onClick={() => open({ kind: 'issue' })}
        >
          {PROJECT_ACTIONS.addIssue}
        </Button>
      }
    >
      <LoadState
        loading={stage.loading}
        empty={
          issues.length === 0 &&
          (stage.active ? stage.emptyText : 'Nuk ka probleme. ✓')
        }
      >
        <Box component='ul' className='flex flex-col gap-2'>
          {issues.map((issue) => (
            <Box component='li' key={issue.id}>
              <IssueRow
                issue={issue}
                action={
                  issue.status === IssueStatus.OPEN && (
                    <Button
                      size='sm'
                      color='success'
                      variant='light'
                      fullWidth
                      leftSection={<IconCheck size={16} aria-hidden />}
                      onClick={() => open({ kind: 'resolveIssue', issue })}
                    >
                      {PROJECT_ACTIONS.resolveIssue}
                    </Button>
                  )
                }
              />
            </Box>
          ))}
        </Box>
      </LoadState>
    </Panel>
  );
};

export default ProjectIssuesSection;
