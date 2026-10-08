import {
  ENGINEER_PHASES,
  ENGINEER_PHASE_COUNT,
  ENGINEER_TEXT,
  ENGINEER_STATUS_LOOKS,
  LOW_STOCK_BY_KIND,
  PHASE_INDEX,
  PHASE_LABELS,
  SITE_TYPE_LABELS,
  type StatusLook,
} from '@/config';
import {
  EngineerPhase,
  type CalcWarning,
  type ICalcParams,
  type IEngineerProject,
  type IEngineerStockItem,
  type IEngineerTask,
  type IMaterialRequest,
  type ISolarCalcInput,
  type ISolarCalcResult,
  type ISolarCalculation,
} from '@/interfaces';
import { formatEuro, formatNumber } from './formatNumber';
import { formatQuantity } from './formatQuantity';
import { pluralize } from './pluralize';
import { phaseProgress } from './solarCalc';

// The engineer workspace's sentences, built from its data.

type ProjectPhase = Pick<IEngineerProject, 'phase' | 'finished'>;

/** Phases closed so far: 4 when the project is in the 5th. */
export const phasesDone = (p: ProjectPhase) =>
  p.finished ? ENGINEER_PHASE_COUNT : PHASE_INDEX[p.phase];

/** "Shtëpi · 7,2 kWp" ("? kWp" before the system is designed). */
export const engineerProjectLine = (
  p: Pick<IEngineerProject, 'siteType' | 'kwp'>,
) =>
  `${SITE_TYPE_LABELS[p.siteType]} · ${p.kwp === null ? '?' : formatNumber(p.kwp, 2)} kWp`;

/** "Faza: Instalimi · 4/7 të kryera". */
export const phaseLine = (p: ProjectPhase) =>
  p.finished
    ? `Të ${ENGINEER_PHASE_COUNT} fazat të kryera`
    : `Faza: ${PHASE_LABELS[p.phase]} · ${phasesDone(p)}/${ENGINEER_PHASE_COUNT} të kryera`;

/** "Faza 5 nga 7: Instalimi". */
export const phaseStepLine = (p: ProjectPhase) =>
  p.finished
    ? `Të ${ENGINEER_PHASE_COUNT} fazat të kryera`
    : `Faza ${phasesDone(p) + 1} nga ${ENGINEER_PHASE_COUNT}: ${PHASE_LABELS[p.phase]}`;

/** The phase after this one; null after the last (Dorëzimi). */
export const nextPhaseOf = (p: Pick<IEngineerProject, 'phase'>) =>
  ENGINEER_PHASES[PHASE_INDEX[p.phase] + 1] ?? null;

/** Under "Çka mbetet" while items are open: where ticking them leads. */
export const remainingHint = (p: Pick<IEngineerProject, 'phase'>) => {
  if (p.phase === EngineerPhase.DESIGN) return ENGINEER_TEXT.designHint;
  const next = nextPhaseOf(p);
  return next
    ? `Kur t'i shënosh të gjitha, kalon te «${next.label}».`
    : ENGINEER_TEXT.handoverRule;
};

/** The card's chip; a late project says why: "Vonohet: KEDS". */
export const engineerStatusLook = (
  p: Pick<IEngineerProject, 'status' | 'lateReason'>,
): StatusLook => {
  const look = ENGINEER_STATUS_LOOKS[p.status];
  return p.lateReason
    ? { ...look, label: `${look.label}: ${p.lateReason}` }
    : look;
};

/** "40 m nga 60 m" for measured work, else null. */
export const taskProgress = (t: IEngineerTask) =>
  t.target === null
    ? null
    : `${formatNumber(t.progress ?? 0)} ${t.unit ?? ''} nga ${formatNumber(t.target)} ${t.unit ?? ''}`.replace(
        /\s+/g,
        ' ',
      );

/** What can be taken: on hand minus reserved and reported damaged. */
export const freeOf = (item: IEngineerStockItem) =>
  item.onHand - item.reserved - item.damaged;

/** Free stock at a glance: enough, little, or none. */
export const stockLevel = (item: IEngineerStockItem) => {
  const free = freeOf(item);
  if (free <= 0) return 'none';
  return item.kind && free < LOW_STOCK_BY_KIND[item.kind] ? 'little' : 'enough';
};

/** "Kabllo DC · 120 m · Projekti B". */
export const requestLine = (r: IMaterialRequest) =>
  [r.itemName, formatQuantity(r.quantity, r.unit), r.projectName]
    .filter(Boolean)
    .join(' · ');

/** " për Projekti B", or nothing when the request has no project. */
export const forProject = (r: Pick<IMaterialRequest, 'projectName'>) =>
  r.projectName ? ` për ${r.projectName}` : '';

/** A calculator warning as a plain sentence. */
export const calcWarningSentence = (w: CalcWarning) => {
  switch (w.kind) {
    case 'ROOF':
      return `Çatia është e vogël: duhen ≈ ${formatNumber(w.neededM2)} m², ka vetëm ${formatNumber(w.roofM2)} m².`;
    case 'STRING':
      return `Në një varg hyjnë më së shumti ${w.maxPerString} panele: ndaji në ${w.strings} vargje.`;
    case 'INVERTER_SMALL':
      return `Inverteri ${formatNumber(w.inverterKw, 1)} kW është më i vogël se ${formatNumber(w.neededKw, 2)} kW që duhen.`;
    case 'NO_INVERTER':
      return 'Stoku nuk ka asnjë inverter. Shtoje te Stoku para ofertës.';
    case 'SPECS':
      return `Mungojnë të dhënat teknike (Voc/Vmax) te Stoku për ${w.name}.`;
  }
  // What is left: stock missing.
  return `Mungon në stok: ${w.names.join(', ')}. Rezervoje ose porosite para instalimit.`;
};

type FormulaInput = Pick<
  ISolarCalcInput,
  'annualKwh' | 'roofAreaM2' | 'distanceM'
>;

/** "Si llogaritet?": the 13 formulas, in words, with today's numbers. */
export const calcFormulaRows = (
  r: ISolarCalcResult,
  input: FormulaInput,
  params: ICalcParams,
  progress: { done: number; total: number } | null,
) => {
  const n = formatNumber;
  return [
    {
      name: 'kWp të nevojshëm',
      formula: 'konsumi vjetor ÷ prodhimi specifik',
      value: `${n(input.annualKwh)} ÷ ${n(r.specificYield)} = ${n(r.kwpNeeded, 2)} kWp`,
    },
    {
      name: 'Numri i paneleve',
      formula: 'kWp × 1000 ÷ fuqia e panelit, lart',
      value: `${n(r.kwpNeeded, 2)} × 1000 ÷ ${r.panel.watts} → ${r.panelCount}`,
    },
    {
      name: 'kWp real',
      formula: 'panele × W ÷ 1000',
      value: `${r.panelCount} × ${r.panel.watts} ÷ 1000 = ${n(r.realKwp, 2)} kWp`,
    },
    {
      name: 'Sipërfaqja e çatisë',
      formula: 'panele × sipërfaqja e panelit × faktori i hapësirës',
      value: `${r.panelCount} × ${n(params.panelAreaM2, 2)} × ${n(params.spaceFactor, 2)} = ${n(r.roofNeededM2, 1)} m² (nga ${n(input.roofAreaM2)})`,
    },
    {
      name: 'Inverteri',
      formula: 'kWp real ÷ raporti DC/AC, më i afërti në stok',
      value: `${n(r.realKwp, 2)} ÷ ${n(params.dcAcRatio, 2)} = ${n(r.inverterKwNeeded, 2)} kW → ${r.inverter?.name ?? 'asnjë'}`,
    },
    {
      name: 'Panele për varg',
      formula:
        'Vmax e inverterit ÷ (Voc e panelit × faktori i të ftohtit), poshtë',
      value:
        r.inverter?.vmax != null && r.panel.voc !== null
          ? `${r.inverter.vmax} ÷ (${n(r.panel.voc, 1)} × ${n(params.coldFactor, 2)}) → ${r.maxPanelsPerString}`
          : '– (mungon Voc ose Vmax te Stoku)',
    },
    {
      name: 'Kablloja',
      formula: 'distanca × 2 × rezerva',
      value: `${n(input.distanceM)} × 2 × ${n(params.cableReserve, 2)} = ${n(r.cableM)} m`,
    },
    {
      name: 'Prodhimi vjetor',
      formula: 'kWp real × prodhimi specifik',
      value: `${n(r.realKwp, 2)} × ${n(r.specificYield)} = ${n(r.annualProductionKwh)} kWh`,
    },
    {
      name: 'Kursimi vjetor',
      formula: 'më e vogla nga prodhimi e konsumi × çmimi i rrymës',
      value: `${n(Math.min(r.annualProductionKwh, input.annualKwh))} × ${n(params.electricityPrice, 3)} = ${formatEuro(r.annualSavingEur)}`,
    },
    {
      name: 'Çmimi i ofertës',
      formula: '(materiali + puna + transporti) × (1 + marzha)',
      value: `(${formatEuro(r.materials.total)} + ${formatEuro(r.labourEur)} + ${formatEuro(params.transportEur)}) × ${n(1 + params.marginPct / 100, 2)} = ${formatEuro(r.offerPrice)}`,
    },
    {
      name: 'Kthimi i investimit',
      formula: 'çmimi ÷ kursimi vjetor',
      value:
        r.paybackYears === null
          ? '–'
          : `${formatEuro(r.offerPrice)} ÷ ${formatEuro(r.annualSavingEur)} = ${n(r.paybackYears, 1)} vjet`,
    },
    {
      name: 'Stoku i lirë',
      formula: 'gjendja − e rezervuara; e kuqe kur nuk mjafton',
      value: r.stock
        .map((s) => `${s.name}: ${n(s.free)} / ${n(s.need)}`)
        .join(' · '),
    },
    {
      name: 'Progresi',
      formula: 'fazat e kryera ÷ 7',
      value: progress
        ? `${progress.done} ÷ ${progress.total} = ${phaseProgress(progress.done, progress.total)} %`
        : 'Zgjidh një projekt te «Klienti».',
    },
  ];
};

/** "OF-2026-12", as the PDF numbers the offer. */
export const offerNumber = (c: Pick<ISolarCalculation, 'id' | 'createdAt'>) =>
  `OF-${new Date(c.createdAt).getFullYear()}-${c.id}`;

/** "7,15 kWp · 13 × 550 W · €4 920". */
export const offerLine = ({ result }: Pick<ISolarCalculation, 'result'>) =>
  `${formatNumber(result.realKwp, 2)} kWp · ${result.panelCount} × ${result.panel.watts} W · ${formatEuro(result.offerPrice)}`;

/** 42 -> "0:42", 125 -> "2:05". */
export const formatDuration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** "≈" figures are rounded to tens, as the PDF shows them. */
const tens = (value: number) => Math.round(value / 10) * 10;

/** The result's rows (PDF p.3), rounded the way the PDF shows them. */
export const calcSummaryRows = (r: ISolarCalcResult, roofAreaM2: number) => [
  {
    label: 'Prodhimi vjetor',
    value: `≈ ${formatNumber(tens(r.annualProductionKwh))} kWh`,
  },
  { label: 'Mbulon konsumin', value: `${formatNumber(r.coveragePct)} %` },
  {
    label: 'Çatia e nevojshme',
    value: `≈ ${formatNumber(r.roofNeededM2)} m² nga ${formatNumber(roofAreaM2)}`,
  },
  {
    label: 'Kursimi vjetor',
    value: `≈ ${formatEuro(tens(r.annualSavingEur))}`,
  },
  {
    label: 'Kthimi i investimit',
    value:
      r.paybackYears === null
        ? 'pa kursim'
        : `≈ ${pluralize(Math.max(1, Math.round(r.paybackYears)), 'vit', 'vjet')}`,
  },
];
