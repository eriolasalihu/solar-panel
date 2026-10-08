import { Box, Button } from '@mantine/core';
import { IconAlertTriangle, IconCheck } from '@tabler/icons-react';
import { LoadState, Panel } from '@/components/common';
import { PROJECT_ACTIONS } from '@/config';
import { useProjectActions } from '@/hooks';
import { IssueStatus } from '@/interfaces';
import IssueRow from './IssueRow';

/** "Problemet": open ones first; "Zgjidhe" asks how it was solved. */
const ProjectIssuesSection = () => {
  const { project, open } = useProjectActions();
  return (
    <Panel
      title='Problemet'
      action={
        <Button
          size='md'
          variant='light'
          color='danger'
          fullWidth
          leftSection={<IconAlertTriangle size={20} aria-hidden />}
          onClick={() => open({ kind: 'issue' })}
        >
          {PROJECT_ACTIONS.addIssue}
        </Button>
      }
    >
      <LoadState empty={project.issues.length === 0 && 'Nuk ka probleme. ✓'}>
        <Box component='ul' className='flex flex-col gap-3'>
          {project.issues.map((issue) => (
            <Box component='li' key={issue.id}>
              <IssueRow
                issue={issue}
                action={
                  issue.status === IssueStatus.OPEN && (
                    <Button
                      size='md'
                      color='success'
                      variant='light'
                      fullWidth
                      leftSection={<IconCheck size={20} aria-hidden />}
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
