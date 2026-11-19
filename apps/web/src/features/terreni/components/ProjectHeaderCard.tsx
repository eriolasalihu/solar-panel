import { IconRuler } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { projectPath } from '@/routes/paths';
import { formatQty } from '@/features/terreni/format';
import { isRoofTemplate, type ProjectDetail } from '@/features/terreni/shared';
import { cx } from '@/components/common';
import {
  Chip,
  inWorkText,
  LiveChip,
  ProgressRing,
  Tag,
  TCard,
} from '@/features/terreni/components';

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

/**
 * The band on top of a project: name and capacity, where and for whom,
 * the chips (type, what is in progress, live), the progress ring, the
 * quantities strip and the note on where the quantities come from.
 */
const ProjectHeaderCard = ({
  detail,
  live,
}: {
  detail: ProjectDetail;
  live: boolean;
}) => {
  const { project, blueprint, progress } = detail;
  const inProgress = detail.phases.filter((p) =>
    progress?.phasesInProgress.includes(p.code),
  );
  const title = project.capacityLabel
    ? `${project.title}, ${project.capacityLabel}`
    : project.title;
  // A roof project names its own quantities (six, from its template).
  const roof = isRoofTemplate(blueprint?.templateCode ?? project.templateCode);
  const strip =
    roof && blueprint?.quantityLabels?.length
      ? blueprint.quantityLabels
      : QUANTITY_STRIP;

  return (
    <TCard padding={false} as='section' aria-label='Projekti'>
      <div className='grid items-center gap-5 px-5 py-5 sm:px-[26px] sm:py-[22px] md:grid-cols-[minmax(0,1fr)_auto]'>
        <div className='min-w-0'>
          <h2 className='text-2xl font-extrabold tracking-tightest text-default'>
            {title}
          </h2>
          <div className='mt-0.5 text-secondary'>
            {[project.location, project.client].filter(Boolean).join(' · ')}
            {' · nënkontraktori: '}
            {project.contractor ?? '—'}
          </div>
          <div className='mt-3 flex flex-wrap items-center gap-2'>
            <Chip tone='primary'>
              {roof
                ? 'Në kulm · fazat e punës në kulm'
                : `${project.mountTypeLabel} · fazat e punës në tokë`}
            </Chip>
            {progress && (
              <Chip tone='warning'>
                {inWorkText(inProgress, progress.gateOpen, roof)}
              </Chip>
            )}
            {detail.permit && (
              <Chip tone='soft'>
                Kyçja: hapi {detail.permit.current} nga{' '}
                {detail.permit.steps.length}
              </Chip>
            )}
            <LiveChip live={live} />
            <Link
              to={projectPath(project.id)}
              className='text-sm font-semibold text-primary-fg hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
            >
              Profili i projektit →
            </Link>
          </div>
        </div>
        {progress && (
          <div className='justify-self-start md:justify-self-end'>
            <ProgressRing
              pct={progress.pct}
              done={progress.phasesDone}
              total={progress.phasesApplicable}
            />
          </div>
        )}
      </div>
      {blueprint && (
        <>
          <dl
            className={cx(
              'grid grid-cols-2 border-t border-line',
              roof
                ? 'sm:grid-cols-3 xl:grid-cols-6'
                : 'sm:grid-cols-4 xl:grid-cols-7',
            )}
          >
            {strip.map(({ key, label, unit }, i) => (
              <div
                key={key}
                className={cx(
                  'border-b border-r border-line px-4 py-3.5 last:border-r-0 sm:px-[18px] [&:nth-child(2n)]:border-r-0',
                  roof
                    ? 'sm:[&:nth-child(2n)]:border-r sm:[&:nth-child(3n)]:border-r-0 sm:[&:nth-child(n+4)]:border-b-0 xl:border-b-0 xl:[&:nth-child(3n)]:border-r xl:[&:nth-child(6n)]:border-r-0'
                    : 'sm:border-b-0 sm:[&:nth-child(2n)]:border-r sm:[&:nth-child(4n)]:border-r-0 xl:[&:nth-child(4n)]:border-r xl:[&:nth-child(7n)]:border-r-0',
                )}
                data-index={i}
              >
                <dd className='text-lg font-extrabold tabular-nums text-default'>
                  {formatQty(blueprint.quantities[key] ?? 0)}
                  {unit ? ` ${unit}` : ''}
                </dd>
                <dt className='text-xs text-secondary'>{label}</dt>
              </div>
            ))}
          </dl>
          <div className='flex flex-wrap items-center gap-2 border-t border-line px-5 pb-3.5 pt-2.5 text-xs text-tertiary sm:px-[26px]'>
            <IconRuler size={16} aria-hidden className='shrink-0' />
            <span>
              <b className='text-secondary'>Sasitë e projektit</b>
              {blueprint.quantitiesNote
                ? ` — ${blueprint.quantitiesNote}.`
                : '.'}
            </span>
            <Tag kind='prop' />
            <span>
              sasitë vijnë nga faza 5.4 dhe janë objektivat e fazave në terren.
            </span>
          </div>
        </>
      )}
    </TCard>
  );
};

export default ProjectHeaderCard;
