import { ActionIcon, Box, Collapse, Text, UnstyledButton } from '@mantine/core';
import { IconArrowUpRight, IconCamera } from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { IconTile, Panel, TagPill } from '@/components/common';
import { STAGE_BY_KEY } from '@/config';
import { useTerreniMe, useTerreniProjects } from '@/features/terreni/queries';
import { terreniProjectPath } from '@/features/terreni/routes';
import type { ProjectRow } from '@/features/terreni/shared/terreni-types';
import {
  ProjectStage,
  ProjectStatus,
  type IProjectListItem,
} from '@/interfaces';
import { ROUTE_PATHS } from '@/routes/paths';
import { formatKw, pluralize, timeAgo } from '@/utils';
import ProjectStatusBadge from './ProjectStatusBadge';
import { FoldButton } from './WaitingOn';

/** Three lines show; the rest fold. */
const FOLD_AFTER = 3;

type FieldLine = {
  id: number;
  title: string;
  project: IProjectListItem | undefined;
  row: ProjectRow | undefined;
};

/** "Instalimi · raporti i fundit 2 ditë më parë · 34 kW". */
const detailOf = ({ project, row }: FieldLine) =>
  [
    project ? STAGE_BY_KEY[project.stage].label : row?.mountTypeLabel,
    row?.lastReport &&
      `raporti i fundit ${timeAgo(row.lastReport.submittedAt)}`,
    project?.capacityKw != null
      ? formatKw(project.capacityKw)
      : (row?.capacityLabel ?? null),
  ]
    .filter(Boolean)
    .join(' · ');

const FieldRow = ({ line }: { line: FieldLine }) => {
  const missing = line.row?.hasReportToday === false;
  return (
    <Box component='li'>
      <UnstyledButton
        component={Link}
        to={terreniProjectPath(line.id, { tab: 'raportet' })}
        className='group flex w-full items-start gap-3.5 rounded-[14px] py-3.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
      >
        <IconTile
          icon={IconCamera}
          tone={missing ? 'warning' : 'success'}
          className='!h-11 !w-11 !rounded-[14px]'
        />
        <Box className='min-w-0 flex-1'>
          <Box className='flex items-start justify-between gap-2'>
            <Text className='min-w-0 text-[15px] font-bold leading-snug text-default transition-colors group-hover:text-primary-fg'>
              {line.title}
            </Text>
            <span className='shrink-0'>
              {missing ? (
                <TagPill label='Pa raport sot' tone='warning' />
              ) : (
                line.project && (
                  <ProjectStatusBadge status={line.project.status} size='sm' />
                )
              )}
            </span>
          </Box>
          <Text className='mt-1 text-caption text-secondary'>
            {detailOf(line)}
          </Text>
        </Box>
      </UnstyledButton>
    </Box>
  );
};

/**
 * "Terreni sot": the projects in the field today (the installation stage,
 * and the ground projects that report daily), each with its last daily
 * report and "Pa raport sot" when none came in today. A line opens the
 * project's reports in Terreni; ↗ opens Terreni. Shown only to the logins
 * Terreni is open to; it reads the list Terreni already loads.
 */
const TerreniToday = ({
  projects,
  className,
}: {
  /** The overview's projects (stage, status, power). */
  projects: IProjectListItem[];
  className?: string;
}) => {
  // The menu already asks who may open Terreni; read its answer from the
  // cache instead of asking again (a closed login would get a second 403).
  const me = useTerreniMe(false);
  const allowed = me.access !== undefined && !me.closed;
  const { data } = useTerreniProjects(allowed);
  const [open, setOpen] = useState(false);
  if (!allowed) return null;

  const rows = new Map((data?.rows ?? []).map((r) => [r.id, r]));
  const byId = new Map(projects.map((p) => [p.id, p]));
  const ids = new Set<number>();
  for (const p of projects) {
    if (
      p.stage === ProjectStage.INSTALLATION &&
      p.status !== ProjectStatus.DONE
    ) {
      ids.add(p.id);
    }
  }
  for (const r of data?.rows ?? []) {
    if (r.isLive && r.hasReportToday !== null) ids.add(r.id);
  }
  const lines: FieldLine[] = [...ids]
    .map((id) => ({
      id,
      title: byId.get(id)?.title ?? rows.get(id)?.title ?? '',
      project: byId.get(id),
      row: rows.get(id),
    }))
    // No report today first, then the longest silence.
    .sort(
      (a, b) =>
        Number(b.row?.hasReportToday === false) -
          Number(a.row?.hasReportToday === false) ||
        (a.row?.lastReport?.submittedAt ?? '').localeCompare(
          b.row?.lastReport?.submittedAt ?? '',
        ),
    );
  if (lines.length === 0) return null;
  const shown = lines.slice(0, FOLD_AFTER);
  const rest = lines.slice(FOLD_AFTER);
  const missing = lines.filter((l) => l.row?.hasReportToday === false).length;

  return (
    <Panel
      title='Terreni sot'
      description={[
        pluralize(lines.length, 'projekt në terren', 'projekte në terren'),
        missing > 0 && `${missing} pa raport sot`,
      ]
        .filter(Boolean)
        .join(' · ')}
      className={className}
      action={
        <ActionIcon
          component={Link}
          to={ROUTE_PATHS.TERRENI}
          variant='default'
          size={38}
          radius={12}
          aria-label='Terreni'
        >
          <IconArrowUpRight size={18} aria-hidden />
        </ActionIcon>
      }
    >
      <Box component='ul' className='divide-y divide-line'>
        {shown.map((line) => (
          <FieldRow key={line.id} line={line} />
        ))}
      </Box>
      {rest.length > 0 && (
        <>
          <Collapse in={open}>
            <Box
              component='ul'
              className='divide-y divide-line border-t border-line'
            >
              {rest.map((line) => (
                <FieldRow key={line.id} line={line} />
              ))}
            </Box>
          </Collapse>
          <FoldButton
            open={open}
            rest={rest.length}
            onToggle={() => setOpen((o) => !o)}
          />
        </>
      )}
    </Panel>
  );
};

export default TerreniToday;
