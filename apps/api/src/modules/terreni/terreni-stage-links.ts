import { ProjectStage } from '@prisma/client';
import { STEP_BY_CODE } from '../../common/phases';

/**
 * Phases drive the project stage (decision 4): a Terreni phase marked
 * KRYER ticks the project's stage steps below (common/phases.ts) and, when
 * the project is still behind, moves it forward to that step's stage
 * (ProjectsService.changeStageIn, forced with the reason "Nga Terreni:
 * faza …", never backwards). Only ticks: a step ticked by hand stays,
 * reopening a phase does not untick. 8.12 Komisionimi done ticks 5.3
 * Dorëzimi, and syncOutcomeFromHandover wins the deal.
 *
 * Keyed by the blueprint phase code. Steps without a phase (2.2 Kontrata,
 * 5.1 Kyçja me KEDS, 5.4 Garancia, the 3.x stock steps except P6's) stay
 * with the team and the stock module.
 */
export const PHASE_STAGE_LINKS: Record<string, string[]> = {
  P1: ['1.1', '1.2'], // Projektimi: the request and the site are known
  P2: ['2.1'], // Ofertimi -> Oferta
  P6: ['3.2', '3.3', '3.4'], // Porosia e materialeve: ordered, shipped, arrived
  F1: ['4.1'], // Përgatitja e punishtes -> Përgatitja
  F3: ['4.2'], // Montimi i konstruksionit -> Struktura
  F4: ['4.3'], // Montimi i paneleve -> Panelet
  F5: ['4.5'], // Montimi i inverterëve -> Inverteri
  F10: ['4.4'], // Lidhjet e kabllove -> Kabllimi
  F12: ['4.6', '5.2', '5.3'], // Komisionimi -> Testimi, Testimi dhe pranimi, Dorëzimi
};

/**
 * The same links for a roof project (template kulm-v1, where the codes
 * mean other phases): 1 Takimi me klientin, 3 Ofertimi, 6 Porosia dhe
 * dërgimi, 7.1 Përgatitja, 7.2 Konstruksioni, 7.4 Panelet, 7.5 Inverterët
 * dhe lidhjet, 7.7 Komisionimi.
 */
export const KULM_PHASE_STAGE_LINKS: Record<string, string[]> = {
  P1: ['1.1', '1.2'],
  P3: ['2.1'],
  P6: ['3.2', '3.3', '3.4'],
  F1: ['4.1'],
  F2: ['4.2'],
  F4: ['4.3'],
  F5: ['4.5', '4.4'],
  F7: ['4.6', '5.2', '5.3'],
};

/** Phase codes repeat across templates: the links of this template. */
export const stageLinksFor = (templateCode: string | null | undefined) =>
  templateCode === 'kulm-v1' ? KULM_PHASE_STAGE_LINKS : PHASE_STAGE_LINKS;

/**
 * The number and short title of each linked phase, as the blueprint
 * numbers them (docs/terreni-toke/blueprint-toke.json; checked against it
 * by terreni-stage-links.spec.ts). Only for the label on a stage step: the
 * phase content itself always comes from the database.
 */
export const LINKED_PHASE_TITLES: Record<
  string,
  { nr: string; title: string }
> = {
  P1: { nr: '1', title: 'Projektimi' },
  P2: { nr: '2', title: 'Ofertimi' },
  P6: { nr: '6', title: 'Porosia e materialeve' },
  F1: { nr: '8.1', title: 'Përgatitja e punishtes' },
  F3: { nr: '8.3', title: 'Montimi i konstruksionit' },
  F4: { nr: '8.4', title: 'Montimi i paneleve' },
  F5: { nr: '8.5', title: 'Montimi i inverterëve' },
  F10: { nr: '8.10', title: 'Lidhjet e kabllove' },
  F12: { nr: '8.12', title: 'Komisionimi' },
};

/** Step code -> the Terreni phase that ticks it ("4.2" -> "F3"). */
export const STEP_PHASE_LINKS: Record<string, string> = Object.fromEntries(
  Object.entries(PHASE_STAGE_LINKS).flatMap(([phase, steps]) =>
    steps.map((step) => [step, phase]),
  ),
);

/** "Terreni faza 8.3 · Montimi i konstruksionit", shown on the stage step. */
export const terreniSourceLabel = (code: string | null) => {
  const phase = code ? STEP_PHASE_LINKS[code] : undefined;
  const t = phase ? LINKED_PHASE_TITLES[phase] : undefined;
  return t ? `Terreni faza ${t.nr} · ${t.title}` : null;
};

/** The stage a ticked step belongs to. */
export const stageOfStep = (code: string): ProjectStage | null =>
  STEP_BY_CODE.get(code)?.stage ?? null;

const STAGE_ORDER = [
  ProjectStage.REQUEST,
  ProjectStage.OFFER,
  ProjectStage.MATERIAL,
  ProjectStage.INSTALLATION,
  ProjectStage.HANDOVER,
];

export const stageIndex = (stage: ProjectStage) => STAGE_ORDER.indexOf(stage);

/** The furthest stage the phases in KRYER ask for (null: no link). */
export function stageForDonePhases(
  doneCodes: string[],
  links: Record<string, string[]> = PHASE_STAGE_LINKS,
): ProjectStage | null {
  let best: ProjectStage | null = null;
  for (const code of doneCodes) {
    for (const step of links[code] ?? []) {
      const stage = stageOfStep(step);
      if (stage && (best === null || stageIndex(stage) > stageIndex(best))) {
        best = stage;
      }
    }
  }
  return best;
}

/** "Nga Terreni: faza 8.12 Komisionimi" */
export const stageMoveReason = (nr: string, shortTitle: string) =>
  `Nga Terreni: faza ${nr} ${shortTitle}`;
