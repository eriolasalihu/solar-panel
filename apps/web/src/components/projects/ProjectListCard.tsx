import { Avatar, Box, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { Card, cx } from '@/components/common';
import { STAGE_COUNT } from '@/config';
import type { IProjectListItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import {
  formatDate,
  projectSubtitle,
  stageSentence,
  stageShort,
} from '@/utils';
import { NextStepBox, ProjectStatusBadge } from '@/components/projects';

/**
 * A project in "Listë" on a phone: its initials, the name with what and
 * how big it is and its code, the status at the right; the next step in
 * a soft box; then the five stages as bars with the stage in words, and
 * the deadline (red, with the days, when late). A late project's card has
 * a red outline. The whole card opens the profile.
 */
const ProjectListCard = ({ project }: { project: IProjectListItem }) => {
  const late = project.daysLate > 0;
  return (
    <Card
      component={Link}
      to={projectPath(project.id)}
      interactive
      padding='none'
      className={cx(
        'flex flex-col gap-3 !rounded-card-sm p-4',
        late && '!ring-danger-line',
      )}
    >
      <Box className='flex items-start gap-3'>
        <Avatar
          name={project.title}
          color='initials'
          variant='light'
          size={38}
          radius={11}
          aria-hidden
          classNames={{ placeholder: 'text-xs font-bold' }}
        />
        <Box className='min-w-0 flex-1'>
          <Text className='truncate text-[15px] font-bold leading-snug text-default'>
            {project.title}
          </Text>
          <Text className='truncate text-caption tabular-nums text-secondary'>
            {[projectSubtitle(project), project.code]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </Box>
        <Box className='shrink-0'>
          <ProjectStatusBadge status={project.status} size='sm' />
        </Box>
      </Box>

      {(project.nextStep || project.currentPhase) && (
        <NextStepBox phase={project.currentPhase}>
          {project.nextStep}
        </NextStepBox>
      )}

      <Box className='flex items-center gap-2.5'>
        <span
          role='img'
          aria-label={stageSentence(project)}
          className='flex shrink-0 gap-1'
        >
          {Array.from({ length: STAGE_COUNT }, (_, i) => (
            <span
              key={i}
              className={cx(
                'h-1.5 w-4 rounded-full',
                i + 1 < project.stageNumber
                  ? 'bg-success-solid'
                  : i + 1 === project.stageNumber
                    ? 'bg-accent'
                    : 'bg-line-strong',
              )}
            />
          ))}
        </span>
        <Text className='min-w-0 flex-1 truncate text-caption font-semibold tabular-nums text-default'>
          {stageShort(project)}
        </Text>
        {project.stageDueAt && (
          <Text
            className={cx(
              'shrink-0 whitespace-nowrap text-caption tabular-nums',
              late ? 'font-bold text-danger-fg' : 'text-secondary',
            )}
          >
            Afati{' '}
            <span className={late ? undefined : 'font-bold text-default'}>
              {formatDate(project.stageDueAt, 'dd.MM')}
            </span>
            {late && ` · ${project.daysLate} ditë`}
          </Text>
        )}
      </Box>
    </Card>
  );
};

export default ProjectListCard;
