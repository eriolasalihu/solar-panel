import {
  IconAlertTriangle,
  IconArrowRight,
  IconBuildingWarehouse,
  IconCalculator,
  IconCamera,
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconFileText,
  IconFlag,
  IconHammer,
  IconListDetails,
  IconMapPin,
  IconNotebook,
  IconSun,
  IconTruckDelivery,
  type Icon,
} from '@tabler/icons-react';
import {
  EngineerPhase,
  EngineerProjectStatus,
  MaterialRequestStatus,
  RoofType,
  StockKind,
  WaitingAction,
  type EngineerProjectsFilter,
  type ICalcParams,
  type ICityYield,
} from '@/interfaces';
import {
  ROUTE_PATHS,
  engineerCalcPath,
  engineerFieldPath,
  engineerProjectPath,
} from '@/routes/paths';
import { optionsOf } from './options';
import type { StatusLook, Tone } from './tones';

// One word for one thing in the engineer's workspace ("Inxhinieri"),
// after the client's PDF "Hapësira e Rronit". Names, labels and
// sentences only; the data comes from nestjs-api's /engineer.

/** The five buttons at the bottom of the phone. */
export const ENGINEER_NAV: {
  label: string;
  path: string;
  icon: Icon;
  /** Active only on this exact path (the index screen). */
  end?: boolean;
}[] = [
  { label: 'Sot', path: ROUTE_PATHS.ENGINEER, icon: IconSun, end: true },
  {
    label: 'Projektet',
    path: ROUTE_PATHS.ENGINEER_PROJECTS,
    icon: IconListDetails,
  },
  { label: 'Kalkulo', path: ROUTE_PATHS.ENGINEER_CALC, icon: IconCalculator },
  {
    label: 'Stoku',
    path: ROUTE_PATHS.ENGINEER_STOCK,
    icon: IconBuildingWarehouse,
  },
  { label: 'Terreni', path: ROUTE_PATHS.ENGINEER_FIELD, icon: IconMapPin },
  { label: 'Shënime', path: ROUTE_PATHS.ENGINEER_NOTES, icon: IconNotebook },
];

/** The 7 phases, in order, each with its line from the PDF (p.6). */
export const ENGINEER_PHASES: {
  phase: EngineerPhase;
  label: string;
  /** What happens, in a few words. */
  short: string;
  /** The screen where it is done. */
  screen: string;
}[] = [
  {
    phase: EngineerPhase.VISIT,
    label: 'Vizita',
    short: 'Foto dhe matje',
    screen: 'Terreni',
  },
  {
    phase: EngineerPhase.DESIGN,
    label: 'Projekti',
    short: 'Panele, inverter',
    screen: 'Kalkulo',
  },
  {
    phase: EngineerPhase.OFFER,
    label: 'Oferta',
    short: 'PDF te klienti',
    screen: 'Kalkulo',
  },
  {
    phase: EngineerPhase.STOCK,
    label: 'Stoku',
    short: 'Besi miraton',
    screen: 'Stoku',
  },
  {
    phase: EngineerPhase.INSTALL,
    label: 'Instalimi',
    short: 'Raport me zë',
    screen: 'Terreni',
  },
  {
    phase: EngineerPhase.GRID,
    label: 'Kyçja (KEDS)',
    short: 'Dokumentet KEDS',
    screen: 'Projektet',
  },
  {
    phase: EngineerPhase.HANDOVER,
    label: 'Dorëzimi',
    short: 'Lista e kontrollit',
    screen: 'Terreni',
  },
];

export const ENGINEER_PHASE_COUNT = ENGINEER_PHASES.length;

/** A phase's place, 0-based: also the number of phases done before it. */
export const PHASE_INDEX = Object.fromEntries(
  ENGINEER_PHASES.map((p, i) => [p.phase, i]),
) as Record<EngineerPhase, number>;

export const PHASE_LABELS = Object.fromEntries(
  ENGINEER_PHASES.map((p) => [p.phase, p.label]),
) as Record<EngineerPhase, string>;

export const ENGINEER_STATUS_LOOKS: Record<EngineerProjectStatus, StatusLook> =
  {
    [EngineerProjectStatus.ON_SITE]: {
      label: 'Në terren',
      tone: 'info',
      icon: IconHammer,
    },
    [EngineerProjectStatus.OFFER]: {
      label: 'Oferta',
      tone: 'warning',
      icon: IconFileText,
    },
    [EngineerProjectStatus.LATE]: {
      label: 'Vonohet',
      tone: 'danger',
      icon: IconAlertTriangle,
    },
    [EngineerProjectStatus.VISIT_TODAY]: {
      label: 'Vizita sot',
      tone: 'primary',
      icon: IconMapPin,
    },
    [EngineerProjectStatus.ON_TRACK]: {
      label: 'Në rregull',
      tone: 'success',
      icon: IconCircleCheck,
    },
    [EngineerProjectStatus.DONE]: {
      label: 'Përfunduar',
      tone: 'neutral',
      icon: IconFlag,
    },
  };

/** "Projektet"'s filter chips. */
export const ENGINEER_PROJECT_FILTERS: {
  value: EngineerProjectsFilter;
  label: string;
}[] = [
  { value: 'ALL', label: 'Të gjitha' },
  { value: 'LATE', label: 'Vonohen' },
  { value: 'TODAY', label: 'Sot' },
];

/** A project card's one button: where the work of now gets done. */
export type ProjectCardAction = {
  label: string;
  icon: Icon;
  to: (projectId: number) => string;
};

const OPEN_PROJECT: ProjectCardAction = {
  label: 'Hap projektin',
  icon: IconArrowRight,
  to: engineerProjectPath,
};

/**
 * The card's button by phase, after each phase's `screen` above: the field
 * phases go straight to the quick report, design and offer to Kalkulo
 * (both open on the project via `?project=`). Stoku has no project view,
 * so it opens as is; KEDS papers live on the project page.
 */
export const PROJECT_CARD_ACTIONS: Record<EngineerPhase, ProjectCardAction> = {
  [EngineerPhase.VISIT]: {
    label: 'Shkruaj raport',
    icon: IconCamera,
    to: engineerFieldPath,
  },
  [EngineerPhase.DESIGN]: {
    label: 'Hap Kalkulo',
    icon: IconCalculator,
    to: engineerCalcPath,
  },
  [EngineerPhase.OFFER]: {
    label: 'Hap Kalkulo',
    icon: IconCalculator,
    to: engineerCalcPath,
  },
  [EngineerPhase.STOCK]: {
    label: 'Hap stokun',
    icon: IconBuildingWarehouse,
    to: () => ROUTE_PATHS.ENGINEER_STOCK,
  },
  [EngineerPhase.INSTALL]: {
    label: 'Shkruaj raport',
    icon: IconCamera,
    to: engineerFieldPath,
  },
  [EngineerPhase.GRID]: OPEN_PROJECT,
  [EngineerPhase.HANDOVER]: {
    label: 'Shkruaj raport',
    icon: IconCamera,
    to: engineerFieldPath,
  },
};

/** A finished project has nothing left to do but look. */
export const PROJECT_CARD_DONE_ACTION = OPEN_PROJECT;

/** The card's "what now" line. */
export const PROJECT_CARD_TEXT = {
  nextStep: 'Hapi i radhës',
  /** Design closes by itself when a calculation is saved for the project. */
  designNext: 'Ruaj një kalkulim te «Kalkulo»',
  closeHandover: 'Mbyll dorëzimin',
  late: 'faza aktuale vonohet',
} as const;

export const MATERIAL_REQUEST_LOOKS: Record<MaterialRequestStatus, StatusLook> =
  {
    [MaterialRequestStatus.PENDING]: {
      label: 'Pret miratimin e Besit',
      tone: 'warning',
      icon: IconClock,
    },
    [MaterialRequestStatus.APPROVED]: {
      label: 'Miratuar nga Besi',
      tone: 'success',
      icon: IconCircleCheck,
    },
    [MaterialRequestStatus.PICKED_UP]: {
      label: 'U shkarkua nga depoja',
      tone: 'neutral',
      icon: IconTruckDelivery,
    },
    [MaterialRequestStatus.REJECTED]: {
      label: 'Refuzuar nga Besi',
      tone: 'danger',
      icon: IconCircleX,
    },
  };

/** The one button on a "Pret nga ty" card. */
export const WAITING_ACTION_LABELS: Record<WaitingAction, string> = {
  [WaitingAction.CONFIRM_PICKUP]: 'Konfirmo',
  [WaitingAction.OPEN_OFFER]: 'Hap ofertën',
  [WaitingAction.OPEN_PROJECT]: 'Hap projektin',
};

/**
 * Below this much free, an item is "little" (amber); at 0 it is "none"
 * (red). About what one or two houses take.
 */
export const LOW_STOCK_BY_KIND: Record<StockKind, number> = {
  [StockKind.PANEL]: 26,
  [StockKind.INVERTER]: 2,
  [StockKind.CABLE]: 100,
  [StockKind.MOUNTING]: 26,
};

/** How much is free, as a Tone: the dot and the number take its colour. */
export const STOCK_LEVEL_TONES = {
  enough: 'success',
  little: 'warning',
  none: 'danger',
} as const satisfies Record<string, Tone>;

/** The dot in words, for screen readers. */
export const STOCK_LEVEL_WORDS = {
  enough: 'mjafton',
  little: 'pak',
  none: 'nuk ka',
} as const;

// ---------- Calculator ----------

export const ROOF_TYPE_LABELS: Record<RoofType, string> = {
  [RoofType.PITCHED_TILE]: 'Pjerrët · tjegull',
  [RoofType.PITCHED_METAL]: 'Pjerrët · llamarinë',
  [RoofType.FLAT]: 'E sheshtë',
  [RoofType.GROUND]: 'Tokë',
};

export const ROOF_TYPE_OPTIONS = optionsOf(ROOF_TYPE_LABELS);

/**
 * kWh a year per kWp, in place of PVGIS: what "Rikthe vlerat fillestare"
 * brings back (the team's table lives on the server).
 */
export const DEFAULT_CITY_YIELDS: ICityYield[] = [
  { city: 'Prishtinë', yield: 1350 },
  { city: 'Prizren', yield: 1400 },
  { city: 'Pejë', yield: 1330 },
  { city: 'Gjakovë', yield: 1390 },
  { city: 'Gjilan', yield: 1360 },
  { city: 'Ferizaj', yield: 1350 },
  { city: 'Mitrovicë', yield: 1320 },
  { city: 'Podujevë', yield: 1340 },
  { city: 'Fushë Kosovë', yield: 1350 },
  { city: 'Lipjan', yield: 1350 },
];

/**
 * Step 1 starts with the numbers of the PDF's example (p.3, "Klienti C");
 * the client is typed or picked, so no offer goes out under its name.
 */
export const CALC_EXAMPLE = {
  client: '',
  annualKwh: '9 000',
  city: 'Prishtinë',
  roofAreaM2: '48',
  roofType: RoofType.PITCHED_TILE,
  distanceM: '25',
};

/** Step 1's number fields: words and unit. */
export const CALC_NUMBER_FIELDS: Record<
  'annualKwh' | 'roofAreaM2' | 'distanceM',
  { label: string; unit: string }
> = {
  annualKwh: { label: 'Konsumi vjetor', unit: 'kWh' },
  roofAreaM2: { label: 'Sipërfaqja e çatisë', unit: 'm²' },
  distanceM: { label: 'Distanca te inverteri', unit: 'm' },
};

/** The settings' starting values ("Rikthe vlerat fillestare"). */
export const DEFAULT_CALC_PARAMS: ICalcParams = {
  specificYieldOverride: null,
  dcAcRatio: 1.2,
  panelAreaM2: 2.6,
  spaceFactor: 1,
  coldFactor: 1.15,
  cableReserve: 1.1,
  electricityPrice: 0.085,
  marginPct: 20,
  labourPerKwp: 150,
  transportEur: 300,
  mountingPerPanel: 38,
  cablePerM: 0.9,
};

type ParamKey = Exclude<keyof ICalcParams, 'specificYieldOverride'>;

/** "Cilësimet": each number with its words and allowed range. */
export const CALC_PARAM_FIELDS: {
  key: ParamKey;
  label: string;
  unit: string;
  min: number;
  max: number;
}[] = [
  { key: 'dcAcRatio', label: 'Raporti DC/AC', unit: '', min: 1, max: 1.5 },
  {
    key: 'panelAreaM2',
    label: 'Sipërfaqja e një paneli',
    unit: 'm²',
    min: 0.5,
    max: 5,
  },
  {
    key: 'spaceFactor',
    label: 'Faktori i hapësirës',
    unit: '',
    min: 1,
    max: 2,
  },
  {
    key: 'coldFactor',
    label: 'Faktori i të ftohtit (Voc)',
    unit: '',
    min: 1,
    max: 1.3,
  },
  {
    key: 'cableReserve',
    label: 'Rezerva e kabllos',
    unit: '',
    min: 1,
    max: 1.5,
  },
  {
    key: 'electricityPrice',
    label: 'Çmimi i rrymës',
    unit: '€/kWh',
    min: 0.01,
    max: 1,
  },
  { key: 'marginPct', label: 'Marzha', unit: '%', min: 0, max: 100 },
  { key: 'labourPerKwp', label: 'Puna', unit: '€/kWp', min: 0, max: 1000 },
  { key: 'transportEur', label: 'Transporti', unit: '€', min: 0, max: 5000 },
  {
    key: 'mountingPerPanel',
    label: 'Konstruksioni',
    unit: '€/panel',
    min: 0,
    max: 500,
  },
  { key: 'cablePerM', label: 'Kablloja DC', unit: '€/m', min: 0, max: 20 },
];

/** The result's stock chip (formula 12). */
export const CALC_STOCK_LOOKS: Record<'ok' | 'short', StatusLook> = {
  ok: { label: 'Stoku: OK', tone: 'success', icon: IconCircleCheck },
  short: { label: 'Mungon', tone: 'danger', icon: IconAlertTriangle },
};

/** "Cilësimet": the yield that replaces the city's, when filled in. */
export const CALC_YIELD_OVERRIDE_FIELD = {
  label: 'Prodhimi specifik (në vend të qytetit)',
  unit: 'kWh/kWp',
  description: 'Lëre bosh që të merret nga qyteti.',
};

/** The two steps of "Kalkulo". */
export const CALC_STEPS = ['Të dhënat', 'Rezultati'] as const;

// ---------- Field report ----------

/** A project page lists this many of its latest offers. */
export const OFFERS_SHOWN = 5;

/** A voice message stops by itself after this long. */
export const VOICE_MAX_SECONDS = 180;

/** Words of the workspace, kept together so they read the same everywhere. */
export const ENGINEER_TEXT = {
  agendaEmpty: 'Sot nuk ka asgjë në agjendë. Ditë e qetë!',
  waitingEmpty: 'Askush nuk pret nga ti tani. Gjithçka në rregull.',
  projectsEmpty: 'Nuk ka asnjë projekt që përputhet. Provo një fjalë tjetër.',
  remainingDone: 'Gjithçka e kësaj faze është kryer.',
  stockFreeInfo:
    'Lirë = gjendja minus ajo që është rezervuar për projekte të tjera dhe ajo që është raportuar e dëmtuar.',
  requestsEmpty:
    'Nuk ke asnjë kërkesë të hapur. Besi i miraton kërkesat, pastaj ti konfirmon shkarkimin këtu.',
  stockSearchEmpty: 'Asnjë artikull me këtë emër. Provo një fjalë tjetër.',
  calcFootnote:
    'Çmimet e paneleve dhe inverterëve janë kostot nga Stoku; puna, transporti dhe marzha nga «Cilësimet».',
  reserveAsksProject:
    'Ky klient nuk është i lidhur me një projekt: «Rezervo materialin» të pyet për projektin.',
  reservePickProject:
    'Ky klient nuk është i lidhur me një projekt. Zgjidh projektin për të cilin rezervohet materiali.',
  offerOpened: 'Oferta u krijua dhe u hap në një faqe të re.',
  offerBlocked:
    'Oferta u krijua. Shfletuesi nuk e hapi vetë: shtyp «Shkarko ofertën».',
  offerPreparing: 'Po krijohet oferta…',
  settingsSaved: 'Cilësimet u ruajtën. Vlejnë për çdo kalkulim të ekipit.',
  voiceTranscriptSoon: 'Transkriptimi me Claude vjen së shpejti.',
  voiceUnsupported:
    'Ky shfletues nuk mund të incizojë zë. Përdor mikrofonin e tastierës së iPhone te «Shënim».',
  noteHint:
    'Në iPhone mund të flasësh në vend që të shkruash: shtyp mikrofonin te tastiera.',
  reportSent: 'Raporti u dërgua. Edoni e sheh pa telefonuar.',
  reportEmpty: 'Shto një foto, një mesazh me zë ose një shënim.',
  pickProject: 'Zgjidh projektin ku je sot.',
  noOpenProjects: 'Nuk ka asnjë projekt të hapur.',
  designHint:
    'Kjo fazë mbyllet vetë kur ruan një kalkulim për këtë projekt te «Kalkulo».',
  reportsEmpty: 'Ende asnjë raport nga terreni për këtë projekt.',
  offersEmpty:
    'Ende asnjë ofertë. Krijoje te «Kalkulo» me «Krijo ofertën PDF».',
  nextPhaseWhy: 'që Edoni e Vigani ta shohin pa telefonuar',
  handoverRule:
    'Dorëzimi mbyllet vetëm kur e gjithë lista e kontrollit është e shënuar.',
} as const;

const API_HINT = 'Kontrolloni internetin dhe rifreskoni faqen.';

/** What each block says when it doesn't load. */
export const ENGINEER_LOAD_ERRORS = {
  today: `Agjenda e sotme nuk u ngarkua. ${API_HINT}`,
  projects: `Projektet nuk u ngarkuan. ${API_HINT}`,
  project: `Projekti nuk u ngarkua. ${API_HINT}`,
  stock: `Stoku nuk u ngarkua. ${API_HINT}`,
  catalog: `Panelet dhe inverterët nuk u ngarkuan. ${API_HINT}`,
  settings: `Cilësimet e kalkulimit nuk u ngarkuan. ${API_HINT}`,
  offers: `Ofertat nuk u ngarkuan. ${API_HINT}`,
} as const;

/**
 * Mantine `color` props for the workspace's buttons: navy with white text,
 * or the sun-yellow accent with navy text; `inkText` for the quiet variants
 * (subtle, light), whose words take the colour. Design-token CSS variables,
 * so dark mode follows.
 */
export const ENGINEER_BUTTON = {
  ink: { color: 'var(--ds-navy)' },
  inkText: { color: 'var(--ds-navy-fg)' },
  accent: { color: 'var(--ds-accent)', c: 'var(--ds-on-accent)' },
} as const;
