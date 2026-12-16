import {
  ActionIcon,
  Box,
  Button,
  CopyButton,
  Progress,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconCopy,
  IconFlag,
  IconHash,
  IconBuildingStore,
  IconMapPin,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BackButton, cx, HeroPill } from '@/components/common';
import { PROJECT_ACTIONS, STAGE_COUNT } from '@/config';
import { useProjectActions, useProjectStageMove } from '@/hooks';
import { ROUTE_PATHS } from '@/routes/paths';
import {
  ProjectFigures,
  ProjectMoreMenu,
  ProjectStatusBadge,
} from '@/components/projects';

type ProjectHeaderProps = {
  /** Opens the side panel (next step, warnings, details). */
  onOpenPanel: () => void;
  panelOpen: boolean;
};

/**
 * «Hapi i radhës» as a button: the checklist count on it, red when the
 * stage is late, green once the list is done, a dot when there are
 * warnings. It opens the side panel.
 */
export const NextStepButton = ({
  onOpenPanel,
  panelOpen,
  compact = false,
}: ProjectHeaderProps & { compact?: boolean }) => {
  const { project } = useProjectActions();
  const move = useProjectStageMove(project);
  const late = project.daysLate > 0;
  const ready = Boolean(move.next) && move.complete;
  const warns = project.alerts.length;
  const says = [
    'Hapi i radhës',
    move.next ? `lista ${move.done} nga ${move.total}` : null,
    late ? `${project.daysLate} ditë vonesë` : null,
    warns ? `${warns} paralajmërime` : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    // The warnings dot sits on the wrapper: the button clips its corners.
    <span className='relative inline-flex shrink-0'>
      <Button
        size={compact ? 'xs' : 'sm'}
        radius='xl'
        variant={ready ? 'filled' : 'light'}
        color={late ? 'danger' : ready ? 'success' : 'navy'}
        onClick={onOpenPanel}
        aria-label={says}
        aria-expanded={panelOpen}
        aria-haspopup='dialog'
        leftSection={<IconFlag size={compact ? 14 : 16} aria-hidden />}
        rightSection={
          move.next ? (
            <span
              aria-hidden
              className={cx(
                'rounded-full px-1.5 py-px text-[11px] font-bold tabular-nums',
                ready ? 'bg-on-primary/25' : 'bg-surface',
              )}
            >
              {move.done}/{move.total}
            </span>
          ) : undefined
        }
      >
        <span className={compact ? 'sr-only' : 'max-sm:sr-only'}>
          {ready ? `Gati: ${move.next?.label}` : 'Hapi i radhës'}
        </span>
      </Button>
      {warns > 0 && (
        <span
          aria-hidden
          className='pointer-events-none absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-danger-solid ring-2 ring-canvas'
        />
      )}
    </span>
  );
};

/** The project's code; a click copies it. */
const CodeChip = ({ code }: { code: string }) => (
  <CopyButton value={code} timeout={1500}>
    {({ copied, copy }) => (
      <Tooltip
        label={copied ? 'U kopjua' : 'Kopjo kodin'}
        withArrow
        color={copied ? 'success' : undefined}
      >
        <UnstyledButton
          onClick={copy}
          aria-label={`Kodi ${code}, kopjo`}
          className='group inline-flex shrink-0 items-center gap-1 rounded-md bg-on-navy/10 px-2 py-0.5 font-mono text-xs font-semibold tracking-wide text-on-navy ring-1 ring-on-navy/20 transition hover:ring-on-navy/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent'
        >
          <IconHash size={12} aria-hidden className='opacity-60' />
          {code}
          {copied ? (
            <IconCheck size={12} aria-hidden />
          ) : (
            <IconCopy
              size={12}
              aria-hidden
              className='opacity-0 transition group-hover:opacity-60'
            />
          )}
        </UnstyledButton>
      </Tooltip>
    )}
  </CopyButton>
);

// The next-step panel's tint: blue normally, red when the stage is
// late, green once its checklist is done.
const PANEL_TONE = {
  primary: {
    box: 'bg-primary-soft/70 ring-primary/15',
    label: 'text-primary-fg',
  },
  danger: { box: 'bg-danger-soft ring-danger-line', label: 'text-danger-fg' },
  success: {
    box: 'bg-success-soft ring-success-line',
    label: 'text-success-fg',
  },
} as const;

/**
 * «Hapi i radhës» as a tinted panel: the stage, the step in words, the
 * checklist as a bar, and the real action: "Kalo te …" once the list is
 * done, else "Hap listën". "Detajet" opens the side panel (warnings,
 * details).
 */
const NextStepPanel = ({ onOpenPanel }: { onOpenPanel: () => void }) => {
  const { project: p, open } = useProjectActions();
  const move = useProjectStageMove(p);
  const late = p.daysLate > 0;
  const ready = Boolean(move.next) && move.complete;
  const tone = PANEL_TONE[late ? 'danger' : ready ? 'success' : 'primary'];
  const percent = move.total ? Math.round((move.done / move.total) * 100) : 100;
  const warns = p.alerts.length;

  return (
    <Box
      component='section'
      aria-label='Hapi i radhës'
      className={cx(
        'flex min-w-0 flex-col justify-between gap-1.5 rounded-2xl px-4 py-2.5 ring-1',
        tone.box,
      )}
    >
      <Box className='flex items-center justify-between gap-2'>
        <Text
          className={cx(
            'flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider',
            tone.label,
          )}
        >
          <IconFlag size={14} aria-hidden />
          {late
            ? `Çfarë duhet bërë · ${p.daysLate} ditë vonesë`
            : ready
              ? 'Gati për fazën tjetër'
              : 'Çfarë duhet bërë tani'}
        </Text>
        <Text className='shrink-0 text-xs text-secondary'>
          Faza {move.current.number} nga {STAGE_COUNT}
        </Text>
      </Box>
      <Text
        className='truncate text-[14.5px] font-semibold leading-snug text-default'
        title={p.nextStep ?? undefined}
      >
        {move.next
          ? (p.nextStep ?? 'Lista e kësaj faze është plotësuar.')
          : 'Projekti është në fazën e fundit: garancia.'}
      </Text>
      {/* One row: the checklist, its count, the actions. What finishing
          the list does is on the bar's tooltip. */}
      <Box className='flex flex-wrap items-center gap-x-3 gap-y-2'>
        {move.next && (
          <Tooltip
            label={
              ready
                ? `Lista u plotësua: projekti mund të kalojë te «${move.next.label}».`
                : `Kur të kryhen të gjitha pikat e listës, projekti kalon te «${move.next.label}».`
            }
            multiline
            w={260}
            withArrow
          >
            <Box className='flex min-w-[140px] flex-1 items-center gap-2.5'>
              <Progress
                size={6}
                radius='xl'
                value={percent}
                color={move.complete ? 'success' : late ? 'danger' : 'primary'}
                className='flex-1'
                aria-label={`Lista e kontrollit: ${move.done} nga ${move.total}`}
              />
              <Text className='shrink-0 text-xs font-semibold tabular-nums text-default'>
                {move.done}/{move.total}
              </Text>
            </Box>
          </Tooltip>
        )}
        <Box className='flex shrink-0 items-center gap-1'>
          {ready && move.next ? (
            <Button
              size='xs'
              color='success'
              rightSection={<IconArrowRight size={14} aria-hidden />}
              onClick={() => open({ kind: 'advance', force: false })}
            >
              Kalo te {move.next.label}
            </Button>
          ) : move.next ? (
            <Button size='xs' variant='default' onClick={onOpenPanel}>
              Shiko listën
            </Button>
          ) : null}
          <Button
            size='xs'
            variant='subtle'
            color={warns > 0 ? 'danger' : 'neutral'}
            onClick={onOpenPanel}
            aria-haspopup='dialog'
          >
            {warns > 0
              ? `${warns} ${warns === 1 ? 'paralajmërim' : 'paralajmërime'}`
              : 'Detajet'}
          </Button>
        </Box>
      </Box>
    </Box>
  );
};

/**
 * The ring on the navy band: how far the whole project is (the stages
 * done, plus the open stage's checklist), with "N/5 faza" under it.
 */
const StageRing = ({ pct, done }: { pct: number; done: number }) => {
  const r = 44;
  const c = 2 * Math.PI * r;
  return (
    <div
      role='img'
      aria-label={`${Math.round(pct * 100)}% · ${done} nga ${STAGE_COUNT} faza të kryera`}
      className='relative grid h-[96px] w-[96px] shrink-0 place-items-center sm:h-[104px] sm:w-[104px]'
    >
      <svg
        viewBox='0 0 104 104'
        className='absolute inset-0 h-full w-full -rotate-90'
      >
        <circle
          cx='52'
          cy='52'
          r={r}
          fill='none'
          stroke='rgb(var(--c-on-navy) / 0.16)'
          strokeWidth='9'
          strokeDasharray='4 7'
        />
        <circle
          cx='52'
          cy='52'
          r={r}
          fill='none'
          stroke='rgb(var(--c-success-solid))'
          strokeWidth='9'
          strokeLinecap='round'
          strokeDasharray={`${c * Math.min(1, Math.max(0, pct))} ${c}`}
          className='transition-[stroke-dasharray] duration-700'
        />
      </svg>
      <div className='text-center leading-none'>
        <b className='text-2xl font-extrabold tabular-nums text-on-navy'>
          {Math.round(pct * 100)}
          <span className='text-[13px]'>%</span>
        </b>
        <small className='mt-1 block text-[10px] font-semibold uppercase tracking-wide text-on-navy/70'>
          {done}/{STAGE_COUNT} faza
        </small>
      </div>
    </div>
  );
};

/**
 * The profile's top, after the Terreni design. A navy band: the ring
 * (how far the project is), the name with its status, who the client is
 * and where, the code (a click copies it), pills for the stage in work
 * and the delay, and "…". Under it, on white, the key numbers as tiles
 * (each says what it means) and «Çfarë duhet bërë tani» with its action;
 * then the 5 stages as cards with their progress (a click filters the
 * page to one). The top bar shows "Projektet › name" from a tablet up; a
 * phone gets "←" here.
 */
const ProjectHeader = ({
  onOpenPanel,
  stageBar,
}: {
  onOpenPanel: () => void;
  panelOpen?: boolean;
  /** The 5 stages, as cards along the card's bottom. */
  stageBar: ReactNode;
}) => {
  const { project } = useProjectActions();
  const move = useProjectStageMove(project);
  const stagesDone = move.current.number - 1;
  const stageShare = move.next ? (move.total ? move.done / move.total : 0) : 1;
  const pct = Math.min(1, (stagesDone + stageShare) / STAGE_COUNT);
  const late = project.daysLate > 0;

  return (
    <Box
      component='header'
      className='overflow-hidden rounded-card bg-surface shadow-card dark:ring-1 dark:ring-line'
    >
      <Box className='flex flex-wrap items-center gap-x-6 gap-y-4 bg-navy px-5 py-5 text-on-navy sm:px-7 sm:py-6'>
        {/* No top bar here from a tablet up: «Kthehu» (the page before)
            sits first on the band; a phone keeps "←" (Projektet). */}
        <BackButton variant='navy' className='-ml-2' />
        <ActionIcon
          component={Link}
          to={ROUTE_PATHS.PROJECTS}
          variant='transparent'
          radius='xl'
          size={34}
          aria-label={`Kthehu te ${PROJECT_ACTIONS.back}`}
          className='-ml-2 shrink-0 text-on-navy hover:bg-on-navy/10 md:!hidden'
        >
          <IconArrowLeft size={18} />
        </ActionIcon>
        <StageRing pct={pct} done={stagesDone} />
        <Box className='min-w-0 flex-1'>
          <Title
            order={1}
            className='text-2xl font-extrabold leading-tight tracking-tight text-on-navy sm:text-[28px]'
          >
            {project.title}
          </Title>
          <Box className='mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-on-navy/70'>
            <span className='inline-flex min-w-0 items-center gap-1.5'>
              <IconBuildingStore size={15} aria-hidden className='shrink-0' />
              Klienti:
              <b className='truncate font-semibold text-on-navy'>
                {project.client.name}
              </b>
            </span>
            {project.location && (
              <span className='inline-flex min-w-0 items-center gap-1.5'>
                <IconMapPin size={15} aria-hidden className='shrink-0' />
                Vendi:
                <b className='truncate font-semibold text-on-navy'>
                  {project.location}
                </b>
              </span>
            )}
            {project.code && <CodeChip code={project.code} />}
          </Box>
          <Box className='mt-3 flex flex-wrap items-center gap-2'>
            <ProjectStatusBadge status={project.status} />
            <HeroPill tone='work'>
              Po punohet: faza {move.current.number} · {move.current.label}
            </HeroPill>
            {late && (
              <HeroPill tone='late'>
                Me vonesë · {project.daysLate} ditë
              </HeroPill>
            )}
          </Box>
        </Box>
        <ProjectMoreMenu />
      </Box>
      <Box className='grid gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]'>
        <ProjectFigures />
        <NextStepPanel onOpenPanel={onOpenPanel} />
      </Box>
      <Box className='border-t border-line'>{stageBar}</Box>
    </Box>
  );
};

export default ProjectHeader;
