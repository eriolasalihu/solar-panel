import { Box, Text } from '@mantine/core';
import {
  IconArrowRight,
  IconBolt,
  IconCalendarEvent,
  IconMapPin,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, cx, PersonAvatar } from '@/components/common';
import { SITE_TYPE_LABELS, STAGE_BY_KEY, STAGE_COUNT } from '@/config';
import type { IProjectListItem } from '@/interfaces';
import { projectPath } from '@/routes/paths';
import { formatDate, formatKw } from '@/utils';
import { ProjectStatusBadge } from '@/components/projects';

/** A small grey chip in the card's footer. */
const Chip = ({
  children,
  danger = false,
}: {
  children: ReactNode;
  danger?: boolean;
}) => (
  <span
    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold tabular-nums ${
      danger
        ? 'bg-danger-soft text-danger-fg'
        : 'bg-surface-muted text-secondary'
    }`}
  >
    {children}
  </span>
);

/**
 * "→ Hapi i radhës" in its soft box (the board's card and the phone list's),
 * with the plan's current phase and the one person who holds it (Fazat).
 */
export const NextStepBox = ({
  children,
  phase,
}: {
  children?: ReactNode;
  phase?: IProjectListItem['currentPhase'];
}) => (
  <Box className='flex items-start gap-2 rounded-[10px] bg-surface-muted px-3 py-2'>
    <IconArrowRight
      size={15}
      aria-hidden
      className='mt-0.5 shrink-0 text-primary-fg'
    />
    <Box className='min-w-0'>
      {children && (
        <Text className='line-clamp-2 text-sub font-medium leading-snug text-default'>
          {children}
        </Text>
      )}
      {phase && (
        <Box className='mt-1 flex min-w-0 items-center gap-1.5 text-caption text-secondary first:mt-0'>
          {phase.person && (
            <PersonAvatar person={phase.person} size={18} aria-hidden />
          )}
          <Text className='min-w-0 truncate text-caption text-secondary'>
            {`Faza ${phase.nr} ${phase.title} · `}
            <span className='font-semibold text-default'>
              {phase.person?.fullName ?? 'pa përgjegjës'}
            </span>
          </Text>
        </Box>
      )}
    </Box>
  </Box>
);

/**
 * A project as a card on the board. Top: the status pill and the code;
 * the title; where and how big, with small icons; the next step in a soft
 * box; the checklist as a thin bar; and a footer with the stage, the
 * deadline (red when late) and who is in charge. A late project's card
 * has a red outline. The whole card opens the profile and lifts on hover.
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
      className={cx(
        'flex flex-col gap-3 !rounded-card-sm p-4 transition-transform duration-150 hover:-translate-y-0.5',
        late && '!ring-danger-line',
      )}
    >
      <Box className='flex items-center justify-between gap-2'>
        <span className='shrink-0 whitespace-nowrap'>
          <ProjectStatusBadge status={project.status} size='sm' />
        </span>
        <Text className='min-w-0 truncate text-xs font-medium tabular-nums text-tertiary'>
          {project.code}
        </Text>
      </Box>

      <Box className='min-w-0'>
        <Text className='text-[15px] font-bold leading-snug text-default'>
          {project.title}
        </Text>
        <Text className='mt-0.5 line-clamp-1 text-sub text-secondary'>
          {what}
        </Text>
        <Box className='mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-caption text-secondary'>
          {where && (
            <span className='inline-flex items-center gap-1'>
              <IconMapPin size={14} aria-hidden />
              {where}
            </span>
          )}
          {project.capacityKw != null && (
            <span className='inline-flex items-center gap-1 tabular-nums'>
              <IconBolt size={14} aria-hidden />
              {formatKw(project.capacityKw)}
            </span>
          )}
        </Box>
      </Box>

      {(project.nextStep || project.currentPhase) && (
        <NextStepBox phase={project.currentPhase}>
          {project.nextStep}
        </NextStepBox>
      )}

      {total > 0 && (
        <Box>
          <Box className='h-1.5 overflow-hidden rounded-full bg-surface-muted'>
            <Box
              className={`h-full rounded-full ${done === total ? 'bg-success-solid' : 'bg-primary'}`}
              style={{ width: `${Math.round((done / total) * 100)}%` }}
            />
          </Box>
          <Text className='mt-1.5 text-xs font-medium tabular-nums text-secondary'>
            Lista {done}/{total}
          </Text>
        </Box>
      )}

      <Box className='flex items-center gap-1.5'>
        <Chip>
          Faza {stage.number}/{STAGE_COUNT}
        </Chip>
        {project.stageDueAt && (
          <Chip danger={late}>
            <IconCalendarEvent size={13} aria-hidden />
            {formatDate(project.stageDueAt, 'dd.MM')}
            {late && ` · ${project.daysLate} ditë`}
          </Chip>
        )}
        <Box className='ml-auto'>
          {project.manager && (
            <PersonAvatar person={project.manager} size={28} round />
          )}
        </Box>
      </Box>
    </Card>
  );
};

export default ProjectCard;
