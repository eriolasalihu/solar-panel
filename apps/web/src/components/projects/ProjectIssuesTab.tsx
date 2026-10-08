import { Box, SegmentedControl, UnstyledButton } from '@mantine/core';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAllProjectIssues } from '@/api/queries';
import { LoadState } from '@/components/common';
import { ISSUE_STATUS_OPTIONS, PROJECT_LOAD_ERRORS } from '@/config';
import { IssueStatus } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import IssueRow from './IssueRow';

/** "Problemet": the problems of every project; a row opens its project. */
const ProjectIssuesTab = () => {
  const [status, setStatus] = useState<IssueStatus>(IssueStatus.OPEN);
  const { data: issues = [], isLoading, isError } = useAllProjectIssues(status);

  return (
    <Box className='flex flex-col gap-4'>
      <SegmentedControl
        size='md'
        aria-label='Cilat probleme'
        className='w-full sm:w-auto sm:self-start'
        data={ISSUE_STATUS_OPTIONS}
        value={status}
        onChange={(value) => setStatus(value as IssueStatus)}
      />
      <LoadState
        loading={isLoading}
        error={isError ? PROJECT_LOAD_ERRORS.issues : null}
        empty={
          issues.length === 0 &&
          (status === IssueStatus.OPEN
            ? 'Nuk ka asnjë problem të hapur. ✓'
            : 'Ende nuk është zgjidhur asnjë problem.')
        }
      >
        <Box component='ul' className='flex flex-col gap-3'>
          {issues.map((issue) => (
            <Box component='li' key={issue.id}>
              <UnstyledButton
                component={Link}
                to={projectPath(issue.project.id)}
                aria-label={`${issue.title}, ${issue.project.title}`}
                className='block w-full rounded-2xl transition-shadow hover:shadow-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
              >
                <IssueRow issue={issue} eyebrow={issue.project.title} />
              </UnstyledButton>
            </Box>
          ))}
        </Box>
      </LoadState>
    </Box>
  );
};

export default ProjectIssuesTab;
