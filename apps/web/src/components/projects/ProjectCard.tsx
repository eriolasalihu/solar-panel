import { Box, Text } from '@mantine/core';
import {
  IconArrowRight,
  IconBolt,
  IconCalendarEvent,
  IconMapPin,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, PersonAvatar } from '@/components/common';
import { SITE_TYPE_LABELS, STAGE_BY_KEY, STAGE_COUNT } from '@/config';
import type { IProjectListItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { formatDate, formatKw } from '@/utils';
import ProjectStatusBadge from './ProjectStatusBadge';

/** A small grey chip in the card's footer. */
const Chip = ({
  children,
  danger = false,
}: {
  children: ReactNode;
  danger?: boolean;
}) => (
  <span
    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
      danger
        ? 'bg-danger-soft text-danger-fg'
        : 'bg-surface-muted text-secondary'
    }`}
  >
    {children}
  </span>
);

/**
 * A project as a card (the board, and the list on a phone). Top: the
 * status pill and the code; the title; where and how big, with small
 * icons; the next step in a soft box; the checklist as a thin bar; and a
 * footer with the stage, the deadline (red when late) and who is in
 * charge. The whole card opens the profile and lifts on hover.
 */
const ProjectCard = ({ project }: { project: IProjectListItem }) => {
  const stage = STAGE_BY_KEY[project.stage];
  const { done, total } = project.checklist;
  const late = project.daysLate > 0;
  const where = project.location;
  const what = project.siteDescription ?? SITE_TYPE_LABELS[project.siteType];

  return (
    <Card
      component={Link}
      to={projectPath(project.id)}
      interactive
      padding='none'
      className='flex flex-col gap-2.5 rounded-2xl p-3.5 transition-transform duration-150 hover:-translate-y-0.5'
    >
      <Box className='flex items-center justify-between gap-2'>
        <ProjectStatusBadge status={project.status} size='sm' />
        <Text className='font-mono text-[11px] text-tertiary'>
          {project.code}
        </Text>
      </Box>

      <Box className='min-w-0'>
        <Text className='text-sm font-semibold leading-snug text-default'>
          {project.title}
        </Text>
        <Text className='mt-0.5 line-clamp-1 text-xs text-secondary'>
          {what}
        </Text>
        <Box className='mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-secondary'>
          {where && (
            <span className='inline-flex items-center gap-1'>
              <IconMapPin size={13} aria-hidden />
              {where}
            </span>
          )}
          {project.capacityKw != null && (
            <span className='inline-flex items-center gap-1'>
              <IconBolt size={13} aria-hidden />
              {formatKw(project.capacityKw)}
            </span>
          )}
        </Box>
      </Box>

      {project.nextStep && (
        <Box className='flex items-start gap-1.5 rounded-lg bg-surface-muted px-2 py-1.5'>
          <IconArrowRight
            size={13}
            aria-hidden
            className='mt-0.5 shrink-0 text-primary-fg'
          />
          <Text className='line-clamp-2 text-xs leading-snug text-default'>
            {project.nextStep}
          </Text>
        </Box>
      )}

      {total > 0 && (
        <Box>
          <Box className='h-1 overflow-hidden rounded-full bg-surface-muted'>
            <Box
              className={`h-full rounded-full ${done === total ? 'bg-success-solid' : 'bg-primary'}`}
              style={{ width: `${Math.round((done / total) * 100)}%` }}
            />
          </Box>
          <Text className='mt-1 text-[11px] text-tertiary'>
            Lista {done}/{total}
          </Text>
        </Box>
      )}

      <Box className='flex items-center gap-1.5 border-t border-line pt-2'>
        <Chip>
          Faza {stage.number}/{STAGE_COUNT}
        </Chip>
        {project.stageDueAt && (
          <Chip danger={late}>
            <IconCalendarEvent size={12} aria-hidden />
            {formatDate(project.stageDueAt, 'dd.MM')}
            {late && ` · ${project.daysLate} ditë`}
          </Chip>
        )}
        <Box className='ml-auto'>
          {project.manager && (
            <PersonAvatar person={project.manager} size={22} />
          )}
        </Box>
      </Box>
    </Card>
  );
};

export default ProjectCard;
