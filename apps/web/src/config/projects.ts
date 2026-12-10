import {
  IconAlertTriangle,
  IconBan,
  IconCalendarCheck,
  IconCash,
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconFileText,
  IconHelpCircle,
  IconHistory,
  IconInfoCircle,
  IconLayoutKanban,
  IconLock,
  IconListCheck,
  IconMapPin,
  IconPackage,
  IconSparkles,
  IconSquare,
  IconSquareCheckFilled,
  IconSquareHalf,
  IconTool,
  IconTruckDelivery,
  type Icon,
} from '@tabler/icons-react';
import {
  BoardColumn,
  ChecklistState,
  GridConnection,
  IssueStatus,
  ProjectEventKind,
  ProjectEventStatus,
  ProjectStage,
  ProjectStatus,
  SiteType,
  type AlertLevel,
  type ProjectProfileTab,
  type ProjectsTab,
} from '@/interfaces';
import { optionsOf } from './options';
import { TONE_TEXT_CLASSES, type StatusLook, type Tone } from './tones';

// One word for one thing, everywhere in the projects workspace: the
// tabs, the board, the profile and the help tab all read from here.

/** One numbered step of a stage ("3.2 Porosia nga Kina"). */
export interface StageStep {
  code: string;
  label: string;
  description: string;
  /** Who does it; null: the team. */
  owner: string | null;
}

/** Who does the installation steps (the field work, Terreni). */
const FIELD_OWNER = 'Raportuesi i terrenit · konfirmon Rroni';

/**
 * The 5 stages and their steps: same numbers and words as nestjs-api's
 * common/phases.ts (the source; each new project gets these steps).
 */
export const PROJECT_STAGES: {
  stage: ProjectStage;
  number: number;
  label: string;
  /** What happens in this stage, in one sentence. */
  description: string;
  /** "Fazë kyçe": Materiali, Instalimi, Kyçja & dorëzimi. */
  isKey: boolean;
  column: BoardColumn;
  /** The numbered steps: the stage's checklist for every new project. */
  steps: StageStep[];
}[] = [
  {
    stage: ProjectStage.REQUEST,
    number: 1,
    label: 'Kërkesa & vizita',
    description: 'Të dhënat e klientit dhe vizita në sit.',
    isKey: false,
    column: BoardColumn.REQUEST_VISIT,
    steps: [
      {
        code: '1.1',
        label: 'Kërkesa',
        description: 'Të dhënat e klientit, vendndodhja, çfarë dëshiron',
        owner: null,
      },
      {
        code: '1.2',
        label: 'Vizita në sit',
        description: 'Matje, foto, kontrolli i panelit elektrik',
        owner: null,
      },
    ],
  },
  {
    stage: ProjectStage.OFFER,
    number: 2,
    label: 'Oferta & kontrata',
    description: 'Dizajni, kalkulimi, oferta, kontrata dhe avansi.',
    isKey: false,
    column: BoardColumn.OFFER_CONTRACT,
    steps: [
      {
        code: '2.1',
        label: 'Oferta',
        description: 'Dizajni, kalkulimi, miratimi',
        owner: 'Rroni → Edon/Vigan',
      },
      {
        code: '2.2',
        label: 'Kontrata',
        description: 'Nënshkrimi dhe avansi',
        owner: null,
      },
    ],
  },
  {
    stage: ProjectStage.MATERIAL,
    number: 3,
    label: 'Materiali',
    description: 'Stoku, porosia, dërgesa dhe mbërritja e materialit.',
    isKey: true,
    column: BoardColumn.MATERIAL,
    steps: [
      {
        code: '3.1',
        label: 'Kontrolli me stokun',
        description: 'Çfarë ka në depo dhe çfarë mungon',
        owner: 'Rroni → Besi',
      },
      {
        code: '3.2',
        label: 'Porosia nga Kina',
        description: 'Çmimi, afati, dokumentet e furnitorit',
        owner: 'Edon / Vigan',
      },
      {
        code: '3.3',
        label: 'Dërgesa',
        description: 'Ndjekja e transportit dhe e dokumenteve',
        owner: 'Besi',
      },
      {
        code: '3.4',
        label: 'Mbërritja në depo',
        description: 'Numërimi dhe konfirmimi, Stoku përditësohet',
        owner: 'Besi',
      },
    ],
  },
  {
    stage: ProjectStage.INSTALLATION,
    number: 4,
    label: 'Instalimi',
    description:
      'Bën Raportuesi i terrenit, konfirmon Rroni. Raport ditor me foto.',
    isKey: true,
    column: BoardColumn.INSTALLATION,
    steps: [
      {
        code: '4.1',
        label: 'Përgatitja',
        description: 'Qasja, siguria, materiali në sit',
        owner: FIELD_OWNER,
      },
      {
        code: '4.2',
        label: 'Struktura',
        description: 'Kornizat dhe shinat, fiksimet',
        owner: FIELD_OWNER,
      },
      {
        code: '4.3',
        label: 'Panelet',
        description: 'Montimi, numri i konfirmuar',
        owner: FIELD_OWNER,
      },
      {
        code: '4.4',
        label: 'Kabllimi',
        description: 'Kabllot DC/AC, metrat, lidhjet',
        owner: FIELD_OWNER,
      },
      {
        code: '4.5',
        label: 'Inverteri',
        description: 'Inverteri dhe mbrojtjet',
        owner: FIELD_OWNER,
      },
      {
        code: '4.6',
        label: 'Testimi',
        description: 'Tensioni, fuqia, kontrolli i sigurisë',
        owner: FIELD_OWNER,
      },
    ],
  },
  {
    stage: ProjectStage.HANDOVER,
    number: 5,
    label: 'Kyçja & dorëzimi',
    description: 'Kyçja në KEDS, pranimi, dorëzimi dhe garancia.',
    isKey: true,
    column: BoardColumn.HANDOVER,
    steps: [
      {
        code: '5.1',
        label: 'Kyçja me KEDS',
        description: 'Procedura e rrjetit dhe dokumentet',
        owner: 'Rroni / Edon',
      },
      {
        code: '5.2',
        label: 'Testimi dhe pranimi',
        description: 'Prova përfundimtare e sistemit',
        owner: 'Rroni',
      },
      {
        code: '5.3',
        label: 'Dorëzimi',
        description: 'Trajnimi, dokumentet, raporti i mbylljes, faturimi final',
        owner: 'Rroni, Erza',
      },
      {
        code: '5.4',
        label: 'Garancia',
        description: 'Monitorim, pastrim, riparime sipas kontratës',
        owner: 'Rroni',
      },
    ],
  },
];

export const STAGE_BY_KEY = Object.fromEntries(
  PROJECT_STAGES.map((s) => [s.stage, s]),
) as Record<ProjectStage, (typeof PROJECT_STAGES)[number]>;

export const STAGE_COUNT = PROJECT_STAGES.length;

export const BOARD_COLUMNS: { column: BoardColumn; label: string }[] =
  PROJECT_STAGES.map((s) => ({
    column: s.column,
    label: `${s.number}. ${s.label}`,
  }));

export const PROJECT_STATUS_LOOKS: Record<ProjectStatus, StatusLook> = {
  [ProjectStatus.LATE]: {
    label: 'Me vonesë',
    tone: 'danger',
    icon: IconAlertTriangle,
  },
  [ProjectStatus.WAITING]: {
    label: 'Në pritje',
    tone: 'warning',
    icon: IconClock,
  },
  [ProjectStatus.ON_TIME]: {
    label: 'Në kohë',
    tone: 'success',
    icon: IconCircleCheck,
  },
  [ProjectStatus.NEW]: { label: 'E re', tone: 'neutral', icon: IconSparkles },
  [ProjectStatus.DONE]: {
    label: 'Përfunduar',
    tone: 'info',
    icon: IconCalendarCheck,
  },
};

/** "Si lexohet tabela": what each status means, in a sentence. */
export const PROJECT_STATUS_SENTENCES: Record<ProjectStatus, string> = {
  [ProjectStatus.LATE]: 'Afati i fazës ka kaluar. Ndiqeni sot.',
  [ProjectStatus.WAITING]:
    'Projekti pret dikë tjetër: klientin, KEDS-in ose materialin nga stoku.',
  [ProjectStatus.ON_TIME]: 'Gjithçka po ecën sipas planit.',
  [ProjectStatus.NEW]: 'Kërkesë e re, e ardhur në 3 ditët e fundit.',
  [ProjectStatus.DONE]: 'Projekti u dorëzua dhe është në garanci, ose u mbyll.',
};

export const SITE_TYPE_LABELS: Record<SiteType, string> = {
  [SiteType.HOME]: 'Shtëpi',
  [SiteType.BUSINESS]: 'Biznes',
  [SiteType.INDUSTRY]: 'Industri',
  [SiteType.AGRICULTURE]: 'Bujqësi',
  [SiteType.EDUCATION]: 'Arsim',
  [SiteType.PUBLIC]: 'Institucion publik',
  [SiteType.OTHER]: 'Tjetër',
};

export const SITE_TYPE_OPTIONS = optionsOf(SITE_TYPE_LABELS);

export const GRID_CONNECTION_LABELS: Record<GridConnection, string> = {
  [GridConnection.ON_GRID]: 'Me rrjetin, pa bateri',
  [GridConnection.HYBRID]: 'Hibrid, me bateri',
  [GridConnection.OFF_GRID]: 'Pa rrjet (off-grid)',
};

export const GRID_CONNECTION_OPTIONS = optionsOf(GRID_CONNECTION_LABELS);

export const EVENT_KIND_LABELS: Record<ProjectEventKind, string> = {
  [ProjectEventKind.VISIT]: 'Vizitë në terren',
  [ProjectEventKind.INSTALL]: 'Instalim',
  [ProjectEventKind.DELIVERY]: 'Dorëzim',
  [ProjectEventKind.CALL]: 'Thirrje',
  [ProjectEventKind.MEETING]: 'Takim',
  [ProjectEventKind.DOCUMENTS]: 'Dokumente',
  [ProjectEventKind.OFFER]: 'Ofertë',
  [ProjectEventKind.OTHER]: 'Tjetër',
};

export const EVENT_KIND_OPTIONS = optionsOf(EVENT_KIND_LABELS);

/** A planned event's tint by kind; done and problem override it. */
const EVENT_KIND_TONES: Record<ProjectEventKind, Tone> = {
  [ProjectEventKind.VISIT]: 'primary',
  [ProjectEventKind.INSTALL]: 'info',
  [ProjectEventKind.DELIVERY]: 'primary',
  [ProjectEventKind.CALL]: 'neutral',
  [ProjectEventKind.MEETING]: 'neutral',
  [ProjectEventKind.DOCUMENTS]: 'neutral',
  [ProjectEventKind.OFFER]: 'warning',
  [ProjectEventKind.OTHER]: 'neutral',
};

export const EVENT_STATUS_LOOKS: Record<ProjectEventStatus, StatusLook> = {
  [ProjectEventStatus.PLANNED]: {
    label: 'I planifikuar',
    tone: 'info',
    icon: IconClock,
  },
  [ProjectEventStatus.DONE]: {
    label: 'U krye',
    tone: 'success',
    icon: IconCircleCheck,
  },
  [ProjectEventStatus.PROBLEM]: {
    label: 'Problem',
    tone: 'danger',
    icon: IconAlertTriangle,
  },
};

export const EVENT_STATUS_OPTIONS = optionsOf(
  Object.fromEntries(
    Object.values(ProjectEventStatus).map((s) => [
      s,
      EVENT_STATUS_LOOKS[s].label,
    ]),
  ) as Record<ProjectEventStatus, string>,
);

/** Pictures filed under this category are uploaded as photos. */
export const PHOTO_CATEGORY = 'Fotot';

/** The short list to file a document under. */
export const DOCUMENT_CATEGORIES = [
  'Oferta',
  'Kontrata',
  'Skema elektrike',
  'Aplikimi në KEDS',
  'Procesverbali',
  PHOTO_CATEGORY,
  'Tjetër',
];

/** What the document picker accepts (the server allows the same). */
export const DOCUMENT_ACCEPT =
  'application/pdf,image/*,.heic,.heif,.doc,.docx,.xls,.xlsx';

export const CHECKLIST_STATE_LOOKS: Record<
  ChecklistState,
  { label: string; icon: Icon; className: string }
> = {
  [ChecklistState.TODO]: {
    label: 'Pa u bërë',
    icon: IconSquare,
    className: TONE_TEXT_CLASSES.neutral,
  },
  [ChecklistState.PARTIAL]: {
    label: 'Pjesërisht',
    icon: IconSquareHalf,
    className: TONE_TEXT_CLASSES.warning,
  },
  [ChecklistState.DONE]: {
    label: 'U krye',
    icon: IconSquareCheckFilled,
    className: TONE_TEXT_CLASSES.success,
  },
};

export const ISSUE_STATUS_LOOKS: Record<IssueStatus, StatusLook> = {
  [IssueStatus.OPEN]: {
    label: 'I hapur',
    tone: 'danger',
    icon: IconAlertTriangle,
  },
  [IssueStatus.RESOLVED]: {
    label: 'U zgjidh',
    tone: 'success',
    icon: IconCircleCheck,
  },
};

export const ISSUE_STATUS_OPTIONS = [
  { value: IssueStatus.OPEN, label: 'Të hapura' },
  { value: IssueStatus.RESOLVED, label: 'Të zgjidhura' },
];

export const ALERT_LEVEL_LOOKS: Record<AlertLevel, { tone: Tone; icon: Icon }> =
  {
    DANGER: { tone: 'danger', icon: IconAlertTriangle },
    WARNING: { tone: 'warning', icon: IconClock },
    INFO: { tone: 'info', icon: IconInfoCircle },
  };

/** A project's stock request, as the "Materiali nga stoku" chip reads. */
export const MATERIAL_LOOKS = {
  issued: { label: 'Doli', tone: 'success', icon: IconCircleCheck },
  reserved: { label: 'E rezervuar', tone: 'info', icon: IconLock },
  pending: { label: 'Pret miratimin', tone: 'warning', icon: IconClock },
  rejected: { label: 'Refuzuar', tone: 'danger', icon: IconCircleX },
  cancelled: { label: 'Anuluar', tone: 'neutral', icon: IconBan },
  missing: { label: 'Mungon në stok', tone: 'danger', icon: IconAlertTriangle },
} satisfies Record<string, StatusLook>;

/** An invoice on the profile: paid, due now, or due later. */
export const PAYMENT_LOOKS = {
  paid: { label: 'Paguar', tone: 'success', icon: IconCircleCheck },
  due: { label: 'Në pritje', tone: 'warning', icon: IconClock },
  later: { label: 'Më vonë', tone: 'neutral', icon: IconCalendarCheck },
} satisfies Record<string, StatusLook>;

export type PaymentState = keyof typeof PAYMENT_LOOKS;

/** Button labels: the same action has the same words on every screen. */
export const PROJECT_ACTIONS = {
  newProject: 'Projekt i ri',
  create: 'Krijo projektin',
  save: 'Ruaj ndryshimet',
  advance: 'Kalo te faza tjetër',
  forceAdvance: 'Kalo gjithsesi…',
  changeDue: 'Ndrysho afatin',
  edit: 'Ndrysho të dhënat',
  report: 'Shkruaj raport',
  material: 'Kërko material',
  addToPlan: 'Shto në plan',
  addPlanDay: 'Shto ditë në plan',
  uploadDocument: 'Ngarko dokument',
  addIssue: 'Shëno problem',
  resolveIssue: 'Zgjidhe',
  addWait: 'Shto pritje',
  back: 'Projektet',
  markLost: 'Shëno si të humbur',
  reopen: 'Rihape projektin',
  delete: 'Fshi projektin',
  more: 'Më shumë veprime',
} as const;

export const PROJECTS_TABS: {
  value: ProjectsTab;
  label: string;
  icon: Icon;
}[] = [
  {
    value: 'board',
    label: 'Projektet',
    icon: IconLayoutKanban,
  },
  {
    value: 'issues',
    label: 'Problemet',
    icon: IconTool,
  },
  {
    value: 'how',
    label: 'Si punon',
    icon: IconHelpCircle,
  },
];

/**
 * The tabs of a project's profile, the history last. `fromStage`: shown
 * only from that stage on (Terreni, Materiali and Historiku; stages 1–2
 * keep it to Dokumentet,
 * Paratë and Problemet). `skipStages`: hidden in those stages (Materiali
 * not in 4 Instalimi and 5 Kyçja & dorëzimi; Transporti only in 3 and 4).
 * Paratë stays in every stage:
 * at handover the last këst is still open.
 */
export const PROJECT_PROFILE_TABS: {
  value: ProjectProfileTab;
  label: string;
  icon: Icon;
  fromStage?: number;
  skipStages?: number[];
}[] = [
  // Fazat dhe përgjegjësit: who holds each phase, its dates and needs (the
  // Terreni phases); hidden for logins without Terreni.
  { value: 'fazat', label: 'Fazat', icon: IconListCheck },
  { value: 'field', label: 'Terreni', icon: IconMapPin, fromStage: 3 },
  {
    value: 'material',
    label: 'Materiali',
    icon: IconPackage,
    fromStage: 3,
    skipStages: [4, 5],
  },
  // Transporti (behind TRANSPORTI_V1, useProjectProfileTab hides it while
  // off): only where material moves, 3 Materiali and 4 Instalimi; not in
  // 1 Kërkesa & vizita, 2 Oferta & kontrata or 5 Kyçja & dorëzimi.
  {
    value: 'transport',
    label: 'Transporti',
    icon: IconTruckDelivery,
    skipStages: [1, 2, 5],
  },
  { value: 'documents', label: 'Dokumentet', icon: IconFileText },
  { value: 'money', label: 'Paratë', icon: IconCash },
  { value: 'issues', label: 'Problemet', icon: IconTool },
  { value: 'history', label: 'Historiku', icon: IconHistory, fromStage: 3 },
];

/** In stage 3 Materiali only these: the material is written down there. */
export const MATERIAL_STAGE_TABS: ProjectProfileTab[] = [
  'fazat',
  'transport',
  'documents',
  'money',
  'history',
];

/** "Historiku" shows this many lines before "Shiko të gjitha". */
export const HISTORY_SHOWN = 10;

/** Photos per field report (the server allows the same). */
export const REPORT_MAX_PHOTOS = 10;

/** Photos are shrunk to this many pixels on the longer side. */
export const PHOTO_MAX_SIDE = 2000;

/** The server refuses bigger files. */
export const UPLOAD_MAX_MB = 20;

// The "Si punon" tab.
export const PROJECT_RULES = [
  'Projekti kalon te faza tjetër vetëm kur e gjithë lista e kontrollit e fazës është e shënuar.',
  'Nëse duhet të kalojë pa e plotësuar listën, shtypni «Kalo gjithsesi…» dhe shkruani arsyen. Arsyeja ruhet në historik.',
  'Çdo fazë ka një afat. Kur afati kalon, projekti shfaqet «Me vonesë» dhe del i pari në listë.',
  'Projekti është «Në pritje» kur pret dikë tjetër: klientin, KEDS-in ose materialin nga stoku.',
  'Materiali kërkohet nga projekti me «Kërko material». Menaxheri i stokut e miraton.',
  'Disa hapa shënohen vetë: 3.1–3.4 nga Stoku (kërkesat, porosia, dërgesa), 4.1–4.6 dhe 5.1–5.3 nga puna në terren (raporti ditor që e konfirmon Rroni).',
  'Kur shënohet 5.3 «Dorëzimi», projekti quhet i fituar dhe hyn në garanci (5.4).',
  'Çdo ndryshim ruhet te «Historiku» i projektit: kush, çka dhe kur.',
];

export const PROJECT_WHO_SEES =
  'Tani për tani të gjithë përdoruesit e shohin çdo projekt dhe mund ta ndryshojnë. Aplikacioni ruan kush e shkroi çdo raport dhe kush ngarkoi çdo dokument.';

export const PROJECT_CREATE_STEPS = [
  `Hapni skedën «Projektet» dhe shtypni «${PROJECT_ACTIONS.newProject}».`,
  'Shkruani si quhet projekti, p.sh. «Hala tregtare, Prishtinë».',
  'Zgjidhni klientin, ose shkruani emrin e një klienti të ri.',
  'Zgjidhni çfarë objekti është, ku ndodhet dhe sa kW përafërsisht.',
  `Shtypni «${PROJECT_ACTIONS.create}». Projekti fillon te faza 1, «Kërkesa», me listën e kontrollit gati.`,
];

export const PROJECT_OFFLINE =
  'Aplikacioni ka nevojë për internet. Nëse në terren nuk ka sinjal, shkruani raportin kur të keni internet përsëri – fotot mbeten në telefon. Puna pa internet do të vijë më vonë.';

const API_HINT = 'Kontrolloni internetin dhe rifreskoni faqen.';

/** What each block says when its request fails. */
export const PROJECT_LOAD_ERRORS = {
  overview: `Projektet e sotme nuk u ngarkuan. ${API_HINT}`,
  projects: `Projektet nuk u ngarkuan. ${API_HINT}`,
  project: `Projekti nuk u ngarkua. ${API_HINT}`,
  issues: `Problemet nuk u ngarkuan. ${API_HINT}`,
  reports: `Raportet nuk u ngarkuan. ${API_HINT}`,
  files: `Dokumentet nuk u ngarkuan. ${API_HINT}`,
  history: `Historiku nuk u ngarkua. ${API_HINT}`,
  material: `Materiali nuk u ngarkua. ${API_HINT}`,
  payments: `Pagesat nuk u ngarkuan. ${API_HINT}`,
  stageSummary: `Përmbledhja e fazës nuk u ngarkua. ${API_HINT}`,
} as const;

/** An event's tint: done green, problem red, else by its kind. */
export const eventTone = (event: {
  kind: ProjectEventKind;
  status: ProjectEventStatus;
}): Tone =>
  event.status === ProjectEventStatus.PLANNED
    ? EVENT_KIND_TONES[event.kind]
    : EVENT_STATUS_LOOKS[event.status].tone;
