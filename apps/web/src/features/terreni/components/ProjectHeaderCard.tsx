import { ActionIcon, Button } from '@mantine/core';
import {
  IconArrowBarToDown,
  IconArrowLeft,
  IconArrowRight,
  IconBolt,
  IconBorderAll,
  IconFence,
  IconLayoutGrid,
  IconLayoutRows,
  IconPlugConnected,
  IconRoute,
  IconRuler,
  IconSolarPanel,
  type Icon,
} from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { projectPath } from '@/routes/paths';
import { formatQty } from '@/features/terreni/format';
import { isRoofTemplate, type ProjectDetail } from '@/features/terreni/shared';
import { BackButton, HeroPill } from '@/components/common';
import { inWorkText, ProgressRing } from '@/features/terreni/components';

/** The seven numbers of the strip, in the prototype's order and words. */
const QUANTITY_STRIP: { key: string; label: string; unit?: string }[] = [
  { key: 'panele', label: 'panele' },
  { key: 'tabela', label: 'tabela' },
  { key: 'pila', label: 'pila' },
  { key: 'invertere', label: 'inverterë' },
  { key: 'kanale', label: 'kanale kabllosh', unit: 'm' },
  { key: 'rrethoja', label: 'rrethojë', unit: 'm' },
  { key: 'stringje', label: 'stringje' },
];

/** Each quantity's small picture (a roof's own ones get the ruler). */
const QUANTITY_ICON: Record<string, Icon> = {
  panele: IconSolarPanel,
  tabela: IconLayoutGrid,
  pila: IconArrowBarToDown,
  invertere: IconBolt,
  kanale: IconRoute,
  rrethoja: IconFence,
  stringje: IconPlugConnected,
  // A roof's own ones.
  uprofila: IconLayoutRows,
  kanale_metalike: IconRoute,
  fusha: IconBorderAll,
};

/**
 * The top of a ground or roof project, after the Terreni design: a navy
 * band with the progress ring (share done and phases done), the name with
 * its capacity, where, for whom and the subcontractor, then pills for the
 * type, what is in work, how late it is and whether the page is live;
 * "Profili i projektit →" on the right. Under it the project's
 * quantities as tiles, each with its picture; where they come from is on
 * the ⓘ. The top bar shows "Terreni › name" from a tablet up; a phone
 * gets "←" here.
 */
const ProjectHeaderCard = ({
  detail,
  backTo,
}: {
  detail: ProjectDetail;
  /** Kept for the callers; the design shows no live pill. */
  live?: boolean;
  /** Where "←" goes (the Terreni list); none hides it. */
  backTo?: string;
}) => {
  const { project, blueprint, progress } = detail;
  const inProgress = detail.phases.filter((p) =>
    progress?.phasesInProgress.includes(p.code),
  );
  const roof = isRoofTemplate(blueprint?.templateCode ?? project.templateCode);
  const strip =
    roof && blueprint?.quantityLabels?.length
      ? blueprint.quantityLabels
      : QUANTITY_STRIP;
  // The most days late of the phases not done yet.
  const daysLate = Math.max(
    0,
    ...(progress?.phases ?? [])
      .filter((p) => p.status !== 'kryer' && (p.isLate || p.forecastLate))
      .map((p) => p.daysLate ?? 0),
  );
  const title = project.capacityLabel
    ? `${project.title}, ${project.capacityLabel}`
    : project.title;
  const meta = [project.location, project.client].filter(Boolean).join(' · ');

  return (
    <section
      aria-label='Projekti'
      className='overflow-hidden rounded-card bg-surface shadow-card dark:ring-1 dark:ring-line'
    >
      <div className='flex flex-wrap items-center gap-x-6 gap-y-4 bg-navy px-5 py-5 text-on-navy sm:px-7 sm:py-6'>
        {/* No top bar here from a tablet up: «Kthehu» (the page before)
            sits first on the band. */}
        <BackButton variant='navy' className='-ml-2' />
        {backTo && (
          <ActionIcon
            component={Link}
            to={backTo}
            variant='transparent'
            radius='xl'
            size={34}
            aria-label='Kthehu te Terreni'
            className='-ml-2 shrink-0 text-on-navy hover:bg-on-navy/10 md:!hidden'
          >
            <IconArrowLeft size={18} />
          </ActionIcon>
        )}
        {progress && (
          <div className='flex shrink-0 items-center self-stretch sm:-my-6 sm:border-r sm:border-on-navy/10 sm:py-6 sm:pr-8'>
            <ProgressRing
              onDark
              pct={progress.pct}
              done={progress.phasesDone}
              total={progress.phasesApplicable}
            />
          </div>
        )}
        <div className='min-w-0 flex-1'>
          <h2 className='text-2xl font-extrabold leading-tight tracking-tightest text-on-navy sm:text-[28px]'>
            {title}
          </h2>
          <p className='mt-1 text-sm text-on-navy/70'>
            {meta}
            {meta ? ' · ' : ''}nënkontraktori: {project.contractor ?? '—'}
          </p>
          <div className='mt-3 flex flex-wrap items-center gap-2'>
            <HeroPill tone='soft'>
              {roof
                ? 'Projekt në kulm'
                : `Projekt ${project.mountTypeLabel.toLowerCase()}`}
            </HeroPill>
            {progress && (
              <HeroPill tone='work'>
                {inWorkText(inProgress, progress.gateOpen, roof)
                  .replace(/^Terreni: /, '')
                  .replace(/^në punë/, 'Në punë')
                  .replace(/^Në punë: /, 'Në punë · ')
                  .replace(/^./, (ch) => ch.toUpperCase())}
              </HeroPill>
            )}
            {daysLate > 0 && (
              <HeroPill tone='late'>Me vonesë · {daysLate} ditë</HeroPill>
            )}
          </div>
        </div>
        <Button
          component={Link}
          to={projectPath(project.id)}
          variant='outline'
          radius='xl'
          rightSection={<IconArrowRight size={16} aria-hidden />}
          className='shrink-0 border-on-navy/30 text-on-navy hover:bg-on-navy/10'
        >
          Profili i projektit
        </Button>
      </div>
      {blueprint && (
        <div className='p-3 sm:p-4'>
          <dl
            title={`Sasitë e projektit${blueprint.quantitiesNote ? ` — ${blueprint.quantitiesNote}` : ''}. Vijnë nga faza 5.4 dhe janë objektivat e fazave në terren.`}
            className='m-0 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none'
          >
            {strip.map(({ key, label, unit }) => {
              const QIcon = QUANTITY_ICON[key] ?? IconRuler;
              return (
                <div
                  key={key}
                  className='relative min-w-0 rounded-xl border border-t-2 border-navy-fg/15 border-t-navy-fg/40 bg-primary-soft/40 px-3.5 py-2.5'
                >
                  <span
                    aria-hidden
                    className='absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg bg-navy-fg/10 text-navy-fg/70'
                  >
                    <QIcon size={14} />
                  </span>
                  <dd className='m-0 truncate pr-8 text-xl font-extrabold leading-tight tabular-nums text-navy-fg'>
                    {formatQty(blueprint.quantities[key] ?? 0)}
                    {unit ? ` ${unit}` : ''}
                  </dd>
                  <dt className='truncate text-xs text-secondary'>{label}</dt>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </section>
  );
};

export default ProjectHeaderCard;
