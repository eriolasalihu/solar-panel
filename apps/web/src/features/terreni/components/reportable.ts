import { minPhotosFor } from '../shared/terreni-progress';
import type {
  HartaView,
  ProjectDetail,
  ReporterPhaseCard,
} from '../shared/terreni-types';

/**
 * The field phases a report may go to (applicable, not done), in the
 * shape the form takes — the same the reporter's home gets from the API.
 */
export const reportablePhasesOf = (
  detail: ProjectDetail,
  harta: HartaView | undefined,
): ReporterPhaseCard[] =>
  detail.phases
    .filter(
      (p) =>
        p.section === 'terren' &&
        p.progress.applicable &&
        p.progress.status !== 'kryer',
    )
    .map((p) => ({
      phase: {
        code: p.code,
        nr: p.nr,
        shortTitle: p.shortTitle,
        section: p.section,
        title: p.title,
      },
      status: p.progress.status,
      isSequential: p.isSequential,
      unit: p.unit,
      progress: p.progress,
      steps: p.steps.filter((s) => s.applicable),
      photosRequired: minPhotosFor(p.code),
      tableLabels: harta?.tables.map((t) => t.label) ?? [],
      segmentCount: harta?.trench.segments.length ?? 0,
    }));
