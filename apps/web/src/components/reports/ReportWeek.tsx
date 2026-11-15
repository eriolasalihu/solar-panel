import {
  ActionIcon,
  Avatar,
  Box,
  Collapse,
  Text,
  UnstyledButton,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowUp,
  IconArrowUpRight,
  IconArrowsRightLeft,
  IconBox,
  IconBriefcase,
  IconCamera,
  IconChevronDown,
  IconClockHour4,
  IconHourglassHigh,
  IconSparkles,
  type Icon,
} from '@tabler/icons-react';
import { addDays, format, parseISO } from 'date-fns';
import { sq } from 'date-fns/locale';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  IconTile,
  Panel,
  SectionLabel,
  StatusPill,
  TagPill,
} from '@/components/common';
import { cx } from '@/components/common/cx';
import { PROJECT_STAGES, reportLook, STAGE_COUNT, type Tone } from '@/config';
import type {
  ICompanyReport,
  IReportPlanItem,
  IReportProject,
  ReportTone,
} from '@/interfaces';
import { projectPath, ROUTE_PATHS } from '@/routes/paths';
import { formatEuro, formatKw, pluralize } from '@/utils';

const days = (n: number) => pluralize(n, 'ditë', 'ditë');

/** The report's tones as the app's. */
const TONE_OF: Record<ReportTone, Tone> = {
  ok: 'success',
  warn: 'warning',
  bad: 'danger',
  mute: 'neutral',
};

/** A list longer than `after` shows its first items; the rest fold. */
const Fold = ({
  after,
  items,
  className,
}: {
  after: number;
  items: ReactNode[];
  className: string;
}) => {
  const [open, setOpen] = useState(false);
  const rest = items.slice(after);
  return (
    <>
      <Box className={className}>{items.slice(0, after)}</Box>
      {rest.length > 0 && (
        <>
          <Collapse in={open}>
            <Box className={cx(className, 'mt-2')}>{rest}</Box>
          </Collapse>
          <UnstyledButton
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className='mt-1 flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-sub font-semibold text-primary-fg hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
          >
            <IconChevronDown
              size={16}
              aria-hidden
              className={`transition-transform ${open ? 'rotate-180' : ''}`}
            />
            {open
              ? 'Më pak'
              : rest.length === 1
                ? '+ 1 tjetër'
                : `+ ${rest.length} të tjera`}
          </UnstyledButton>
        </>
      )}
    </>
  );
};

/** "3 të pranuara · 1 e kthyer · 2 presin shqyrtim", or "Të gjitha u pranuan." */
const fieldNote = ({
  submitted,
  approved,
  returned,
}: ICompanyReport['projects']['field']) => {
  if (submitted === 0) return 'Asnjë raport këtë javë.';
  if (approved === submitted) return 'Të gjitha u pranuan.';
  const pending = Math.max(submitted - approved - returned, 0);
  return [
    approved > 0 && `${approved} të pranuara`,
    returned > 0 && `${returned} të kthyera`,
    pending > 0 && `${pending} presin shqyrtim`,
  ]
    .filter(Boolean)
    .join(' · ');
};

/** The stage a project is in (1–5), from how far along it is (0–100). */
const stageOf = (p: IReportProject | undefined) =>
  p ? Math.min(Math.round(p.progress / 25) + 1, STAGE_COUNT) : 0;

/** Five short bars filled up to the stage. */
const StageBars = ({ stage }: { stage: number }) => (
  <span aria-hidden className='flex shrink-0 gap-1'>
    {Array.from({ length: STAGE_COUNT }, (_, i) => (
      <span
        key={i}
        className={cx(
          'h-1.5 w-4 rounded-full',
          i < stage ? 'bg-navy dark:bg-primary' : 'bg-line-strong',
        )}
      />
    ))}
  </span>
);

// ---------- The six numbers ----------

const TILE_TINT = {
  plain: '',
  warning: 'bg-warning-soft',
  danger: 'bg-danger-soft',
} as const;

const Tile = ({
  icon,
  tone,
  label,
  value,
  unit,
  note,
  tint = 'plain',
}: {
  icon: Icon;
  tone: Tone;
  label: string;
  value: number;
  unit?: string;
  note: string;
  tint?: keyof typeof TILE_TINT;
}) => {
  const tinted = tint !== 'plain';
  const fg = tint === 'danger' ? 'text-danger-fg' : 'text-warning-fg';
  return (
    <Box className={cx('min-w-0 px-4 py-3.5', TILE_TINT[tint])}>
      <Box className='flex items-center gap-2.5'>
        <IconTile
          icon={icon}
          tone={tone}
          className={cx(
            '!h-7 !w-7 shrink-0 !rounded-[9px]',
            tinted && '!bg-surface',
          )}
        />
        <Text
          className={cx(
            'min-w-0 truncate text-sub font-medium',
            tinted ? fg : 'text-default',
          )}
        >
          {label}
        </Text>
      </Box>
      <Text
        className={cx(
          'mt-2 text-[24px] font-extrabold leading-none tabular-nums',
          tinted ? fg : 'text-default',
        )}
      >
        {value}
        {unit && <span className='ml-1.5 text-sub font-bold'>{unit}</span>}
      </Text>
      <Text
        title={note}
        className={cx(
          'mt-1.5 truncate text-caption',
          tinted ? fg : 'text-secondary',
        )}
      >
        {note}
      </Text>
    </Box>
  );
};

// ---------- The pipeline ----------

const DOTS = [
  'bg-primary/30',
  'bg-primary/55',
  'bg-primary/75',
  'bg-primary',
  'bg-navy dark:bg-primary',
];

const PipelineCard = ({ p, moved }: { p: IReportProject; moved: boolean }) => {
  const bad = p.status.tone === 'bad';
  const warn = p.status.tone === 'warn';
  return (
    <Link
      to={projectPath(p.id)}
      className={cx(
        'block rounded-tile bg-surface px-3 py-2.5 shadow-card ring-1 transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:ring-line',
        bad ? 'ring-danger-line dark:ring-danger-line' : 'ring-transparent',
      )}
    >
      <span className='block break-words text-sub font-bold leading-snug text-default'>
        {p.title}
      </span>
      <span className='mt-0.5 block text-caption tabular-nums text-secondary'>
        {[
          p.capacityKw != null ? formatKw(p.capacityKw) : null,
          p.valueEur != null ? formatEuro(p.valueEur) : null,
        ]
          .filter(Boolean)
          .join(' · ') || 'pa kW'}
        {(bad || warn) && (
          <span
            className={cx(
              'font-bold',
              bad ? 'text-danger-fg' : 'text-warning-fg',
            )}
          >
            {' · '}
            {p.status.label}
          </span>
        )}
        {moved && (
          <>
            {' · '}
            <span className='inline-flex items-center gap-0.5 font-bold text-success-fg'>
              <IconArrowUp size={12} aria-hidden />
              kaloi
            </span>
          </>
        )}
      </span>
    </Link>
  );
};

const Pipeline = ({ report }: { report: ICompanyReport }) => {
  const { projects } = report;
  const movedIds = new Set(projects.moved.map((m) => m.projectId));
  return (
    <Panel
      title='Pipeline-i në fund të javës'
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
      <Text className='-mt-2 mb-4 flex flex-wrap items-center gap-x-1.5 text-sub text-secondary'>
        {pluralize(projects.active, 'projekt aktiv', 'projekte aktive')} sipas 5
        hapave ·
        <span className='inline-flex items-center gap-0.5 rounded-md bg-success-soft px-1.5 text-caption font-bold text-success-fg'>
          <IconArrowUp size={12} aria-hidden />
          kaloi
        </span>
        ndërroi fazë këtë javë
      </Text>
      <Box className='grid gap-3 overflow-x-auto pb-1 sm:grid-cols-2 lg:grid-cols-5'>
        {PROJECT_STAGES.map((stage, i) => {
          const list = projects.list.filter(
            (p) => p.stageLabel === stage.label,
          );
          return (
            <Box
              key={stage.stage}
              className='min-w-0 rounded-card-sm bg-surface-sunken p-2.5'
            >
              <Box className='flex items-center gap-2 px-1 pb-2 pt-1'>
                <span
                  aria-hidden
                  className={cx('h-2 w-2 shrink-0 rounded-full', DOTS[i])}
                />
                <Text className='min-w-0 flex-1 truncate text-caption font-bold text-default'>
                  {stage.number} · {stage.label}
                </Text>
                <Text className='text-sub font-bold tabular-nums text-default'>
                  {list.length}
                </Text>
              </Box>
              {list.length === 0 ? (
                <Text className='px-1 pb-2 text-caption italic text-tertiary'>
                  Asnjë projekt.
                </Text>
              ) : (
                <Fold
                  after={5}
                  className='flex flex-col gap-2'
                  items={list.map((p) => (
                    <PipelineCard key={p.id} p={p} moved={movedIds.has(p.id)} />
                  ))}
                />
              )}
            </Box>
          );
        })}
      </Box>
    </Panel>
  );
};

// ---------- What stops us ----------

const StopRow = ({
  icon,
  tone,
  title,
  detail,
  badge,
  to,
}: {
  icon: Icon;
  tone: Tone;
  title: string;
  detail?: string | null;
  badge?: ReactNode;
  to?: string | null;
}) => {
  const body = (
    <>
      <IconTile
        icon={icon}
        tone={tone}
        className='!h-10 !w-10 !rounded-[12px]'
      />
      <Box className='min-w-0 flex-1'>
        <Text className='text-sm font-semibold text-default'>{title}</Text>
        {detail && (
          <Text className='text-caption text-secondary'>{detail}</Text>
        )}
      </Box>
      {badge && <span className='shrink-0'>{badge}</span>}
    </>
  );
  const row = 'flex items-center gap-3 py-3';
  return (
    <Box>
      {to ? (
        <Link
          to={to}
          className={cx(
            row,
            '-mx-2 rounded-lg px-2 hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
          )}
        >
          {body}
        </Link>
      ) : (
        <Box className={row}>{body}</Box>
      )}
    </Box>
  );
};

const StopSection = ({ label, rows }: { label: string; rows: ReactNode[] }) =>
  rows.length > 0 ? (
    <Box>
      <SectionLabel className='mb-0 border-b border-line pb-2'>
        {label}
      </SectionLabel>
      <Fold
        after={3}
        className='flex flex-col divide-y divide-line'
        items={rows}
      />
    </Box>
  ) : null;

const pill = (label: string, tone: ReportTone) => (
  <StatusPill look={reportLook(label, tone)} size='sm' />
);

const WhatStops = ({ report }: { report: ICompanyReport }) => {
  const { blockers, projects, stock } = report;
  const empty =
    blockers.waits.length +
      projects.openIssues.length +
      blockers.idleProjects.length +
      blockers.overdueTasks.length +
      stock.attention.length ===
    0;
  return (
    <Panel
      title='Çka po na ndal'
      description='Pritjet, problemet dhe vonesat që bllokojnë projekte.'
    >
      {empty ? (
        <Text className='text-sub text-secondary'>
          Nuk po presim asgjë. Asgjë nuk po na ndal.
        </Text>
      ) : (
        <Box className='flex flex-col gap-5'>
          <StopSection
            label='Pritjet'
            rows={blockers.waits.map((w, i) => (
              <StopRow
                key={`w-${i}`}
                icon={IconHourglassHigh}
                tone={TONE_OF[w.tone]}
                title={w.title}
                detail={w.detail}
                badge={pill(w.badge, w.tone)}
                to={w.link}
              />
            ))}
          />
          <StopSection
            label='Probleme të hapura në projekte'
            rows={projects.openIssues.map((issue, i) => (
              <StopRow
                key={`i-${i}`}
                icon={IconAlertTriangle}
                tone='danger'
                title={issue.title}
                detail={issue.project}
                badge={pill(days(issue.days), 'warn')}
                to={projectPath(issue.projectId)}
              />
            ))}
          />
          <StopSection
            label='Projekte pa lëvizje (21+ ditë)'
            rows={blockers.idleProjects.map((p) => (
              <StopRow
                key={`p-${p.projectId}`}
                icon={IconClockHour4}
                tone='warning'
                title={p.title}
                detail={p.stageLabel}
                badge={pill(days(p.days), 'warn')}
                to={projectPath(p.projectId)}
              />
            ))}
          />
          <StopSection
            label='Detyra me vonesë'
            rows={blockers.overdueTasks.map((t, i) => (
              <StopRow
                key={`t-${i}`}
                icon={IconClockHour4}
                tone='danger'
                title={t.title}
                detail={t.who ?? 'Pa përgjegjës'}
                badge={pill(`${days(t.days)} vonesë`, 'bad')}
              />
            ))}
          />
          <StopSection
            label='Stoku · mungon ose është pak'
            rows={stock.attention.map((a) => (
              <StopRow
                key={`s-${a.productId}`}
                icon={IconBox}
                tone={TONE_OF[a.status.tone]}
                title={a.name}
                detail={a.todo}
                badge={pill(a.status.label, a.status.tone)}
                to={ROUTE_PATHS.STOCK}
              />
            ))}
          />
        </Box>
      )}
    </Panel>
  );
};

// ---------- The team ----------

const TeamWeek = ({ report }: { report: ICompanyReport }) => {
  const { overdueTasks, overloaded } = report.blockers;
  const { field } = report.projects;
  const byWho = new Map<string, number[]>();
  for (const t of overdueTasks) {
    const who = t.who ?? 'Pa përgjegjës';
    byWho.set(who, [...(byWho.get(who) ?? []), t.days]);
  }
  for (const o of overloaded) if (!byWho.has(o.name)) byWho.set(o.name, []);
  const busy = new Map(overloaded.map((o) => [o.name, o.reason]));
  const rows = [...byWho.entries()].sort((a, b) => b[1].length - a[1].length);

  const th = 'px-2 pb-2 text-label uppercase tracking-label text-secondary';
  return (
    <Panel
      title='Ekipi këtë javë'
      description='Detyrat me vonesë sipas personit dhe raportet e terrenit.'
    >
      {rows.length === 0 && field.submitted === 0 ? (
        <Text className='text-sub text-secondary'>
          Asnjë detyrë me vonesë dhe asnjë raport nga terreni këtë javë.
        </Text>
      ) : (
        <Box className='overflow-x-auto'>
          <table className='w-full border-collapse text-left'>
            <thead>
              <tr className='border-b border-line'>
                <th className={th}>Personi</th>
                <th className={cx(th, 'text-center')}>Me vonesë</th>
                <th className={th}>Më e vjetra</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-line'>
              {rows.map(([name, late]) => (
                <tr key={name}>
                  <td className='px-2 py-3'>
                    <Box className='flex items-center gap-2.5'>
                      <Avatar
                        name={name}
                        color='initials'
                        variant='filled'
                        size={30}
                        radius={9}
                        aria-hidden
                        classNames={{ placeholder: 'text-[11px] font-bold' }}
                      />
                      <Box className='min-w-0'>
                        <Text className='text-sm font-bold text-default'>
                          {name}
                        </Text>
                        {busy.get(name) && (
                          <Text className='text-caption text-secondary'>
                            {busy.get(name)}
                          </Text>
                        )}
                      </Box>
                    </Box>
                  </td>
                  <td className='px-2 py-3 text-center text-lead font-bold tabular-nums text-danger-fg'>
                    {late.length || '–'}
                  </td>
                  <td className='px-2 py-3'>
                    {late.length > 0 &&
                      pill(
                        days(Math.max(...late)),
                        Math.max(...late) >= 14 ? 'bad' : 'warn',
                      )}
                  </td>
                </tr>
              ))}
              {field.submitted > 0 && (
                <tr>
                  <td className='px-2 py-3'>
                    <Box className='flex items-center gap-2.5'>
                      <IconTile
                        icon={IconCamera}
                        tone='success'
                        className='!h-[30px] !w-[30px] !rounded-[9px]'
                      />
                      <Text className='text-sm font-bold text-default'>
                        Raportuesi i terrenit
                      </Text>
                    </Box>
                  </td>
                  <td className='px-2 py-3 text-center text-sub font-bold tabular-nums text-default'>
                    {pluralize(field.submitted, 'raport', 'raporte')}
                  </td>
                  <td className='px-2 py-3'>
                    {pill(
                      fieldNote(field).replace(/\.$/, '').toLowerCase(),
                      field.returned > 0 ? 'warn' : 'ok',
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Box>
      )}
    </Panel>
  );
};

// ---------- Next week ----------

/** "9–15 nëntor", or "30 nëntor–6 dhjetor" across a month. */
const nextWeekDays = (end: string) => {
  const from = addDays(parseISO(end), 1);
  const to = addDays(from, 6);
  const month = (d: Date) => format(d, 'MMMM', { locale: sq }).toLowerCase();
  return month(from) === month(to)
    ? `${format(from, 'd')}–${format(to, 'd')} ${month(to)}`
    : `${format(from, 'd')} ${month(from)}–${format(to, 'd')} ${month(to)}`;
};

const PlanRow = ({ item, n }: { item: IReportPlanItem; n: number }) => {
  const body = (
    <>
      <span
        aria-hidden
        className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-on-navy'
      >
        {n}
      </span>
      <Text className='min-w-0 flex-1 text-sm font-bold text-default'>
        {item.title}
      </Text>
      <span className='flex shrink-0 flex-wrap justify-end gap-1.5'>
        {item.who && <TagPill label={item.who} tone='primary' />}
        {item.day && <TagPill label={item.day} tone='neutral' />}
      </span>
    </>
  );
  const row =
    'flex items-center gap-3.5 rounded-tile bg-surface-muted px-4 py-3.5';
  return item.link ? (
    <Link
      to={item.link}
      className={cx(
        row,
        'transition-colors hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
      )}
    >
      {body}
    </Link>
  ) : (
    <Box className={row}>{body}</Box>
  );
};

/**
 * The week on one page: the two sentences beside the one step that
 * matters most; six numbers of the week; where every active project
 * stands at the week's end; what stops us beside the team's week; what
 * moved; and next week's plan.
 */
const ReportWeek = ({ report }: { report: ICompanyReport }) => {
  const { projects, blockers, sales, stock } = report;
  const { field } = projects;
  const byId = new Map(projects.list.map((p) => [p.id, p]));
  const leadsKpi = report.overview.kpis.find((k) => k.key === 'leads');
  const late = blockers.overdueTasks.length;
  const plan = report.nextWeek.some((i) => i.title === report.overview.action)
    ? report.nextWeek
    : [
        { title: report.overview.action, who: null, day: null, link: null },
        ...report.nextWeek,
      ];

  return (
    <Box className='flex flex-col gap-5'>
      {/* The week in two sentences, and the one step that matters most. */}
      <Box className='grid gap-5 rounded-card bg-primary-soft p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start'>
        <Box className='min-w-0'>
          <SectionLabel>Si shkoi java</SectionLabel>
          <Text className='text-[17px] font-semibold leading-relaxed text-default'>
            {report.overview.summary}
          </Text>
        </Box>
        <Box className='rounded-card-sm bg-surface p-5 shadow-card dark:ring-1 dark:ring-line'>
          <SectionLabel>Hapi më i rëndësishëm</SectionLabel>
          <Text className='text-[15px] font-bold leading-snug text-default'>
            {report.overview.action}
          </Text>
        </Box>
      </Box>

      {/* Six numbers of the week. */}
      <Box className='grid grid-cols-2 divide-line overflow-hidden rounded-card-sm bg-surface shadow-card max-md:[&>*:nth-child(odd)]:border-r max-md:[&>*:nth-child(n+3)]:border-t md:grid-cols-3 md:max-xl:[&>*:nth-child(n+4)]:border-t md:max-xl:[&>*:not(:nth-child(3n))]:border-r xl:grid-cols-6 xl:divide-x dark:ring-1 dark:ring-line [&>*]:border-line'>
        <Tile
          icon={IconBriefcase}
          tone='primary'
          label={leadsKpi?.label ?? 'Klientë të rinj'}
          value={sales.newLeads}
          note={leadsKpi?.note ?? ''}
        />
        <Tile
          icon={IconArrowsRightLeft}
          tone='primary'
          label='Lëvizje'
          value={projects.moved.length}
          note='Faza të reja, projekte të nisura a të mbyllura'
        />
        <Tile
          icon={IconSparkles}
          tone='success'
          label='U fitua'
          value={sales.contracts.count}
          note={
            sales.contracts.count > 0
              ? [
                  formatEuro(sales.contracts.valueEur),
                  sales.contracts.capacityKw > 0 &&
                    formatKw(sales.contracts.capacityKw),
                ]
                  .filter(Boolean)
                  .join(' · ')
              : 'Asnjë kontratë këtë javë'
          }
        />
        <Tile
          icon={IconCamera}
          tone='success'
          label='Raporte terreni'
          value={field.submitted}
          note={fieldNote(field)}
        />
        <Tile
          icon={IconClockHour4}
          tone='warning'
          label='Pritje stoku'
          value={stock.requests.pending}
          note={`${stock.requests.approved} u miratuan · ${pluralize(stock.requests.total, 'kërkesë', 'kërkesa')} gjithsej`}
          tint={stock.requests.pending > 0 ? 'warning' : 'plain'}
        />
        <Tile
          icon={IconAlertTriangle}
          tone='danger'
          label='Me vonesë'
          value={late}
          unit='detyra'
          note={
            [
              blockers.idleProjects.length > 0 &&
                `+ ${pluralize(blockers.idleProjects.length, 'projekt pa lëvizje', 'projekte pa lëvizje')}`,
              projects.openIssues.length > 0 &&
                pluralize(projects.openIssues.length, 'problem', 'probleme'),
            ]
              .filter(Boolean)
              .join(' · ') || 'asnjë me vonesë'
          }
          tint={late > 0 ? 'danger' : 'plain'}
        />
      </Box>

      <Pipeline report={report} />

      <Box className='grid items-start gap-5 xl:grid-cols-2'>
        <WhatStops report={report} />
        <TeamWeek report={report} />
      </Box>

      <Panel title='Çka lëvizi këtë javë'>
        {projects.moved.length === 0 ? (
          <Text className='text-sub text-secondary'>
            Asnjë projekt nuk lëvizi këtë javë.
          </Text>
        ) : (
          <Box component='ul' className='grid gap-x-8 md:grid-cols-2'>
            {projects.moved.map((m, i) => (
              <Box
                component='li'
                key={`${m.projectId}-${i}`}
                className='border-b border-line'
              >
                <Link
                  to={projectPath(m.projectId)}
                  className='flex items-center gap-3 rounded-lg py-3 text-sm text-default hover:text-primary-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
                >
                  <StageBars stage={stageOf(byId.get(m.projectId))} />
                  <span className='min-w-0 flex-1'>{m.text}</span>
                </Link>
              </Box>
            ))}
          </Box>
        )}
      </Panel>

      <Panel
        title={`Plani për javën ${report.week.number + 1} · ${nextWeekDays(report.week.end)}`}
        description={pluralize(
          plan.length,
          'gjë për të bërë',
          'gjëra për të bërë',
        )}
      >
        <Box className='flex flex-col gap-2.5'>
          {plan.map((item, i) => (
            <PlanRow key={`${item.title}-${i}`} item={item} n={i + 1} />
          ))}
        </Box>
      </Panel>
    </Box>
  );
};

export default ReportWeek;
