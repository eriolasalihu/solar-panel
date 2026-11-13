import {
  ActionIcon,
  Avatar,
  Box,
  Collapse,
  Text,
  UnstyledButton,
} from '@mantine/core';
import {
  IconArrowUpRight,
  IconChevronDown,
  IconMoodCheck,
} from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, Panel, SectionLabel, TagPill } from '@/components/common';
import {
  ALERT_LEVEL_LOOKS,
  STAGE_BY_KEY,
  STAGE_COUNT,
  type Tone,
} from '@/config';
import type {
  AlertLevel,
  IProjectAlert,
  IProjectListItem,
  ITodayItem,
} from '@/interfaces';
import { projectPath, ROUTE_PATHS } from '@/routes/paths';
import { formatEuro, formatKw, pluralize } from '@/utils';

type Source = ITodayItem['source'] | 'ALERT';

/** A line of the card: a "Sot" item, or a warning shown as one. */
type Line = Omit<ITodayItem, 'source'> & {
  source: Source;
  level?: AlertLevel;
  /** A warning's whole sentence (its short form is the pill). */
  text?: string;
};

/** The four kinds of work, in the order they are shown. */
const GROUPS: { source: Source; label: string }[] = [
  { source: 'EVENT', label: 'Në plan sot' },
  { source: 'DEADLINE', label: 'Afati skadon sot' },
  { source: 'LATE', label: 'Me vonesë: ndiqni' },
  { source: 'ALERT', label: 'Kujdes' },
];

/**
 * The warnings this card doesn't already say: late projects are their
 * own group, long waits sit in "Në pritje", and a deadline that falls
 * today is already a line. What's left: missing stock, a deadline in a
 * day or two with the list unfinished, open issues, missing photos.
 */
const extraAlerts = (alerts: IProjectAlert[], items: ITodayItem[]): Line[] => {
  const dueToday = new Set(
    items.filter((i) => i.source === 'DEADLINE').map((i) => i.projectId),
  );
  return alerts
    .filter(
      (a) =>
        !a.key.startsWith('late-') &&
        !a.key.startsWith('wait-') &&
        !(a.key.startsWith('due-') && dueToday.has(a.projectId)),
    )
    .map((a) => ({
      key: a.key,
      time: null,
      title: a.projectTitle,
      detail: a.short,
      projectId: a.projectId,
      tone: 'red',
      source: 'ALERT',
      daysLate: null,
      level: a.level,
      text: a.text,
    }));
};

/** What a line shows once its project is known. */
type Shown = {
  title: string;
  pill: { label: string; tone: Tone } | null;
  sentence: string | null;
};

const nextStepOf = (project: IProjectListItem | undefined) =>
  project?.nextStep ? `Hapi i radhës: ${project.nextStep}` : null;

/**
 * The words of a line: the project's name with its reason as a pill (how
 * many days late, the deadline, the warning's short form), then one
 * sentence: the warning in full, or the project's next step.
 */
const shownOf = (item: Line, project: IProjectListItem | undefined): Shown => {
  if (item.source === 'ALERT') {
    return {
      title: item.title,
      pill: item.level
        ? { label: item.detail, tone: ALERT_LEVEL_LOOKS[item.level].tone }
        : null,
      sentence: item.text ?? null,
    };
  }
  if (item.source === 'LATE') {
    return {
      title: item.title,
      pill: {
        label:
          item.daysLate === null
            ? 'Me vonesë'
            : `${item.daysLate} ditë me vonesë`,
        tone: 'danger',
      },
      // Without the project the line keeps its own words (code · stage).
      sentence: project ? nextStepOf(project) : item.detail,
    };
  }
  if (item.source === 'DEADLINE') {
    return project
      ? {
          title: project.title,
          pill: { label: 'Afati sot', tone: 'warning' },
          sentence: nextStepOf(project),
        }
      : { title: item.title, pill: null, sentence: item.detail };
  }
  return { title: item.title, pill: null, sentence: item.detail };
};

/** A project's size: its power (kW), else its value (€). */
const sizeOf = (project: IProjectListItem) =>
  project.capacityKw !== null
    ? formatKw(project.capacityKw)
    : project.valueEur !== null
      ? formatEuro(project.valueEur)
      : null;

/**
 * Where the project stands: five bars filled up to its stage, then the
 * stage in words, the project's code and its size (kW, else its value).
 * A wide screen only: a phone says it in one short line (see `brief`).
 */
const StageLine = ({ project }: { project: IProjectListItem }) => {
  const size = sizeOf(project);
  return (
    <Box className='mt-1.5 hidden flex-wrap items-center gap-x-2.5 gap-y-1 sm:flex'>
      <span aria-hidden className='flex shrink-0 gap-1'>
        {Array.from({ length: STAGE_COUNT }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 w-5 rounded-full ${
              i < project.stageNumber ? 'bg-primary' : 'bg-line-strong'
            }`}
          />
        ))}
      </span>
      <Text className='min-w-0 text-caption font-semibold tabular-nums text-default'>
        {[
          `Faza ${project.stageNumber} · ${STAGE_BY_KEY[project.stage].label}`,
          project.code,
          size,
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
    </Box>
  );
};

/** The block left of a line: the hour of a planned job, else the project's initials. */
const Lead = ({ item, name }: { item: Line; name: string }) =>
  item.source === 'EVENT' ? (
    <Box className='flex h-[46px] w-[58px] shrink-0 items-center justify-center rounded-[14px] bg-info-soft text-info-fg'>
      <Text className='text-sm font-bold tabular-nums'>
        {item.time ?? 'Ditën'}
      </Text>
    </Box>
  ) : (
    <Avatar
      name={name}
      color='initials'
      variant='light'
      size={46}
      radius={14}
      aria-hidden
      classNames={{ placeholder: 'text-sm font-bold' }}
    />
  );

const ROW_CLASS = 'flex w-full items-start gap-3.5 py-4 text-left';

/** A line opens its project when it has one. */
const Row = ({ item, children }: { item: Line; children: ReactNode }) =>
  item.projectId === null ? (
    <Box className={ROW_CLASS}>{children}</Box>
  ) : (
    <UnstyledButton
      component={Link}
      to={projectPath(item.projectId)}
      className={`group rounded-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${ROW_CLASS}`}
    >
      {children}
      <span
        aria-hidden
        className='hidden h-9 shrink-0 items-center rounded-control border border-control-line bg-control px-3.5 text-sub font-bold text-default transition-colors group-hover:border-primary group-hover:text-primary-fg sm:inline-flex'
      >
        Shiko
      </span>
    </UnstyledButton>
  );

/** One line: its project, the reason as a pill, where it stands, one sentence. */
const LineItem = ({
  item,
  byId,
}: {
  item: Line;
  byId: Map<number, IProjectListItem>;
}) => {
  const project =
    item.projectId === null ? undefined : byId.get(item.projectId);
  const { title, pill, sentence } = shownOf(item, project);
  return (
    <Box component='li'>
      <Row item={item}>
        <Lead item={item} name={project?.title ?? title} />
        <Box className='min-w-0 flex-1'>
          <Box className='flex items-center gap-2.5'>
            <Text className='min-w-0 truncate text-lead font-bold text-default transition-colors group-hover:text-primary-fg sm:text-title'>
              {title}
            </Text>
            {pill && (
              <span className='max-w-[60%] shrink-0 max-sm:ml-auto'>
                <TagPill label={pill.label} tone={pill.tone} />
              </span>
            )}
          </Box>
          {project && <StageLine project={project} />}
          {sentence && (
            <Text
              className={`mt-1.5 line-clamp-2 text-sub text-secondary ${
                project ? 'max-sm:hidden' : ''
              }`}
            >
              {sentence}
            </Text>
          )}
          {/* A phone: the stage, the size and the
                                sentence as one short paragraph. */}
          {project && (
            <Text className='mt-1 line-clamp-2 text-sub text-secondary sm:hidden'>
              {[`Faza ${project.stageNumber}`, sizeOf(project), sentence]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          )}
        </Box>
      </Row>
    </Box>
  );
};

/** A group shows three lines; the rest fold under "+ n të tjera". */
const FOLD_AFTER = 3;

const GroupLines = ({
  lines,
  byId,
}: {
  lines: Line[];
  byId: Map<number, IProjectListItem>;
}) => {
  const [open, setOpen] = useState(false);
  const shown = lines.slice(0, FOLD_AFTER);
  const rest = lines.slice(FOLD_AFTER);
  return (
    <>
      <Box component='ul' className='divide-y divide-line'>
        {shown.map((item) => (
          <LineItem key={item.key} item={item} byId={byId} />
        ))}
      </Box>
      {rest.length > 0 && (
        <>
          <Collapse in={open}>
            <Box
              component='ul'
              className='divide-y divide-line border-t border-line'
            >
              {rest.map((item) => (
                <LineItem key={item.key} item={item} byId={byId} />
              ))}
            </Box>
          </Collapse>
          <UnstyledButton
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className='mt-1 flex min-h-[40px] w-full items-center gap-1.5 rounded-xl px-2 text-sub font-semibold text-primary-fg hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            <IconChevronDown
              size={16}
              aria-hidden
              className={`transition-transform ${open ? 'rotate-180' : ''}`}
            />
            {open ? 'Më pak' : `+ ${rest.length} të tjera`}
          </UnstyledButton>
        </>
      )}
    </>
  );
};

/** "1 takim · 6 me vonesë": what today holds, in one line. */
const summary = (counts: Record<Source, number>) => {
  const parts = [
    counts.EVENT > 0 && pluralize(counts.EVENT, 'punë në plan', 'punë në plan'),
    counts.DEADLINE > 0 && pluralize(counts.DEADLINE, 'afat sot', 'afate sot'),
    counts.LATE > 0 && `${counts.LATE} me vonesë`,
    counts.ALERT > 0 && `${counts.ALERT} për kujdes`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : undefined;
};

/**
 * "Punët e sotme": what Edon has to do today, in four groups: the plan
 * by hour, the stage deadlines that fall today, the late projects to
 * chase, and "Kujdes": the warnings not said elsewhere (missing stock,
 * open issues…). Each line is its project: the name with the reason as a
 * pill, where it stands in the five stages, and one sentence.
 */
const TodayWork = ({
  items,
  alerts,
  projects = [],
  className,
}: {
  items: ITodayItem[];
  alerts: IProjectAlert[];
  /** The overview's projects: a line shows its project's stage and size. */
  projects?: IProjectListItem[];
  className?: string;
}) => {
  const lines: Line[] = [...items, ...extraAlerts(alerts, items)];
  const counts: Record<Source, number> = {
    EVENT: 0,
    DEADLINE: 0,
    LATE: 0,
    ALERT: 0,
  };
  for (const line of lines) counts[line.source] += 1;
  const byId = new Map(projects.map((p) => [p.id, p]));

  return (
    <Panel
      title='Punët e sotme'
      description={summary(counts)}
      className={className}
      action={
        <ActionIcon
          component={Link}
          to={ROUTE_PATHS.PROJECTS}
          variant='default'
          size={38}
          radius={12}
          aria-label='Projektet'
        >
          <IconArrowUpRight size={18} aria-hidden />
        </ActionIcon>
      }
    >
      {lines.length === 0 ? (
        <EmptyState icon={IconMoodCheck} compact>
          Asgjë për sot: nuk ka plan, afate, vonesa apo paralajmërime.
        </EmptyState>
      ) : (
        <Box className='flex flex-col gap-4'>
          {GROUPS.filter((g) => counts[g.source] > 0).map((group) => (
            <Box key={group.source}>
              <SectionLabel>
                {group.label} ({counts[group.source]})
              </SectionLabel>
              <Box>
                <GroupLines
                  lines={lines.filter((item) => item.source === group.source)}
                  byId={byId}
                />
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Panel>
  );
};

export default TodayWork;
