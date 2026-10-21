import { Box, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { Card } from '@/components/common';
import { ISSUE_STATUS_LOOKS } from '@/config';
import { IssueStatus, type IProjectIssue } from '@/interfaces';
import { formatDayLabel } from '@/utils';

type IssueRowProps = {
  issue: IProjectIssue;
  /** A line above the title, e.g. the project's name. */
  eyebrow?: string;
  /** e.g. the "Zgjidhe" button. */
  action?: ReactNode;
};

/**
 * A problem: open ones have a red edge, solved ones a green edge and the
 * sentence saying how it was solved. One from a daily field report says so.
 */
const IssueRow = ({ issue, eyebrow, action }: IssueRowProps) => {
  const open = issue.status === IssueStatus.OPEN;
  return (
    <Card
      padding='none'
      tone={ISSUE_STATUS_LOOKS[issue.status].tone}
      className='flex flex-col gap-2 p-3 sm:flex-row sm:items-start'
    >
      <Box className='min-w-0 flex-1'>
        {eyebrow && (
          <Text className='text-xs font-semibold text-secondary'>
            {eyebrow}
          </Text>
        )}
        <Text className='text-sm font-semibold text-default'>
          {issue.title}
        </Text>
        {issue.detail && (
          <Text className='text-sm text-secondary'>{issue.detail}</Text>
        )}
        {!open && issue.resolution && (
          <Text className='mt-1 text-sm text-success-fg'>
            <strong>Si u zgjidh:</strong> {issue.resolution}
          </Text>
        )}
        <Text className='mt-1 text-xs text-secondary'>
          {issue.fieldReportId ? 'Nga raporti ditor · ' : ''}
          {open
            ? `Shënuar ${formatDayLabel(issue.createdAt)}${issue.createdBy ? ` nga ${issue.createdBy.fullName}` : ''}`
            : `Zgjidhur ${issue.resolvedAt ? formatDayLabel(issue.resolvedAt) : ''}${issue.resolvedBy ? ` nga ${issue.resolvedBy.fullName}` : ''}`}
        </Text>
      </Box>
      {action && <Box className='shrink-0'>{action}</Box>}
    </Card>
  );
};

export default IssueRow;
