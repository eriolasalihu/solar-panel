import {
  IconAlertOctagon,
  IconAlertTriangle,
  IconArrowBackUp,
  IconArrowDownRight,
  IconArrowUpRight,
  IconBan,
  IconBuildingWarehouse,
  IconCircleCheck,
  IconCircleX,
  IconClipboardCheck,
  IconClock,
  IconGavel,
  IconHandFinger,
  IconHistory,
  IconHomeBolt,
  IconLock,
  IconMapPin,
  IconPackageImport,
  IconPackage,
  IconPackageOff,
  IconPackages,
  IconTool,
  IconTrashX,
  IconTruck,
  IconTruckDelivery,
  type Icon,
} from '@tabler/icons-react';
import {
  ActivityKind,
  DamageLocation,
  DamageStatus,
  ProductCategory,
  ShipmentStatus,
  StockMovementType,
  StockRequestStatus,
  StockRole,
  StockStatus,
  StockUnit,
  type DamageDecision,
  type ImportAction,
  type ImportNumberField,
  type ImportTextField,
  type IStockProduct,
  type ListFilter,
  type StockTab,
} from '@/interfaces';
import { optionsOf } from './options';
import type { StatusLook } from './tones';

/** FilterPills options: 'Të gjitha', then one pill per value. */
const withAll = <T extends string>(
  values: T[],
  labels: Record<T, string>,
): { value: ListFilter<T>; label: string }[] => [
  { value: 'ALL', label: 'Të gjitha' },
  ...values.map((value) => ({ value, label: labels[value] })),
];

export const STOCK_UNIT_LABELS: Record<StockUnit, string> = {
  [StockUnit.PIECE]: 'copë',
  [StockUnit.METER]: 'm',
  [StockUnit.SET]: 'set',
  [StockUnit.PAIR]: 'palë',
};

export const STOCK_UNIT_OPTIONS = optionsOf(STOCK_UNIT_LABELS);

/**
 * "Për kalkulim": what the engineer's calculator reads from a panel or an
 * inverter, each shown only for its category.
 */
export const STOCK_CALC_FIELDS: {
  key: 'vocVolts' | 'maxDcVolts' | 'areaM2';
  category: ProductCategory;
  label: string;
  unit: string;
  description: string;
}[] = [
  {
    key: 'vocVolts',
    category: ProductCategory.PANEL,
    label: 'Voc (tensioni pa ngarkesë)',
    unit: 'V',
    description: 'Nga fleta teknike e panelit, p.sh. 49,5.',
  },
  {
    key: 'areaM2',
    category: ProductCategory.PANEL,
    label: 'Sipërfaqja e një paneli',
    unit: 'm²',
    description: 'Gjatësia × gjerësia, p.sh. 2,6.',
  },
  {
    key: 'maxDcVolts',
    category: ProductCategory.INVERTER,
    label: 'Vmax DC (tensioni maksimal në hyrje)',
    unit: 'V',
    description: 'Nga fleta teknike e inverterit, p.sh. 1000.',
  },
];

// One word for one thing, everywhere in the stock workspace: labels,
// buttons, table headers, modals and the help tab all read from here.

/** The product figures, by field. */
export const STOCK_TERMS = {
  free: 'Mund të merren',
  reserved: 'Të zëna për projekte',
  inStock: 'Në depo',
  minQuantity: 'Minimumi',
  /** Shown instead of a minimum of 0. */
  minNotSet: 'nuk është caktuar',
  requested: 'Të kërkuara (presin përgjigje)',
  inTransit: 'Po vjen',
  damaged: 'Të dëmtuara',
} as const;

/** Button labels: the same action has the same words on every screen. */
export const STOCK_ACTIONS = {
  request: 'Kërko material',
  stockIn: 'Shto mall në stok',
  count: 'Numëro stokun',
  approve: 'Po, mirato',
  reject: 'Jo, refuzo',
  issue: 'Shëno që u mor',
  cancelRequest: 'Anulo kërkesën',
  receive: 'Malli arriti',
  deliver: 'Arriti në terren',
  newShipment: 'Shto mall që po vjen',
  newSiteShipment: 'Shto mall drejt e në terren',
  editShipment: 'Ndrysho të dhënat',
  cancelShipment: 'Anulo dërgesën',
  newProduct: 'Shto produkt',
  import: 'Importo nga Excel',
  reportDamage: 'Raporto mall të dëmtuar',
  decideDamage: 'Vendos',
  deleteDamage: 'Fshi raportin',
  more: 'Më shumë veprime',
  cancel: 'Anulo',
} as const;

export const STOCK_STATUS_LOOKS: Record<StockStatus, StatusLook> = {
  [StockStatus.OK]: {
    label: 'Në rregull',
    tone: 'success',
    icon: IconCircleCheck,
  },
  [StockStatus.LOW]: {
    label: 'Ka pak – duhet porositur',
    tone: 'warning',
    icon: IconAlertTriangle,
  },
  [StockStatus.OUT]: { label: 'Mbaroi', tone: 'danger', icon: IconCircleX },
};

/** Plain-language sentence under the status on a product card. */
export const STOCK_STATUS_HINTS: Record<StockStatus, string> = {
  [StockStatus.OK]: 'Ka mjaftueshëm në depo.',
  [StockStatus.LOW]: 'Ka pak në depo. Duhet porositur.',
  [StockStatus.OUT]: 'Nuk ka asnjë copë në depo. Duhet porositur.',
};

const labelsOf = <T extends string>(looks: Record<T, StatusLook>) =>
  Object.fromEntries(
    (Object.keys(looks) as T[]).map((key) => [key, looks[key].label]),
  ) as Record<T, string>;

export const STOCK_STATUS_FILTERS = withAll(
  Object.values(StockStatus),
  labelsOf(STOCK_STATUS_LOOKS),
);

export const STOCK_REQUEST_STATUS_LOOKS: Record<
  StockRequestStatus,
  StatusLook
> = {
  [StockRequestStatus.PENDING]: {
    label: 'Pret përgjigje',
    tone: 'warning',
    icon: IconClock,
  },
  [StockRequestStatus.APPROVED]: {
    label: 'Miratuar (e zënë)',
    tone: 'primary',
    icon: IconLock,
  },
  [StockRequestStatus.ISSUED]: {
    label: 'U mor',
    tone: 'success',
    icon: IconCircleCheck,
  },
  [StockRequestStatus.REJECTED]: {
    label: 'Refuzuar',
    tone: 'danger',
    icon: IconCircleX,
  },
  [StockRequestStatus.CANCELLED]: {
    label: 'Anuluar',
    tone: 'neutral',
    icon: IconBan,
  },
};

/** The pills above the requests table, in the order of the flow. */
export const STOCK_REQUEST_FILTERS = withAll(
  [
    StockRequestStatus.PENDING,
    StockRequestStatus.APPROVED,
    StockRequestStatus.ISSUED,
    StockRequestStatus.REJECTED,
    StockRequestStatus.CANCELLED,
  ],
  labelsOf(STOCK_REQUEST_STATUS_LOOKS),
);

// Requests in the activity feed read like the request statuses above.
export const ACTIVITY_KIND_LOOKS: Record<ActivityKind, StatusLook> = {
  [ActivityKind.PENDING]:
    STOCK_REQUEST_STATUS_LOOKS[StockRequestStatus.PENDING],
  [ActivityKind.APPROVED]:
    STOCK_REQUEST_STATUS_LOOKS[StockRequestStatus.APPROVED],
  [ActivityKind.REJECTED]:
    STOCK_REQUEST_STATUS_LOOKS[StockRequestStatus.REJECTED],
  [ActivityKind.IN]: {
    label: 'Hyri në depo',
    tone: 'success',
    icon: IconArrowDownRight,
  },
  [ActivityKind.OUT]: {
    label: 'U mor nga depoja',
    tone: 'info',
    icon: IconArrowUpRight,
  },
  [ActivityKind.ADJUSTMENT]: {
    label: 'Korrigjim pas numërimit',
    tone: 'primary',
    icon: IconClipboardCheck,
  },
  [ActivityKind.DAMAGED]: {
    label: 'Doli si i dëmtuar',
    tone: 'danger',
    icon: IconPackageOff,
  },
  [ActivityKind.DAMAGE_REPORTED]: {
    label: 'U raportua i dëmtuar',
    tone: 'warning',
    icon: IconAlertOctagon,
  },
  // The feed row doesn't carry the decision itself; its context says it.
  [ActivityKind.DAMAGE_DECIDED]: {
    label: 'U vendos për mallin e dëmtuar',
    tone: 'info',
    icon: IconGavel,
  },
};

// Movement types are a subset of the activity kinds (same words, same
// looks), so they read the same in the history and the activity feed.
export const MOVEMENT_TYPE_FILTERS = withAll(
  Object.values(StockMovementType),
  labelsOf({
    [StockMovementType.IN]: ACTIVITY_KIND_LOOKS[ActivityKind.IN],
    [StockMovementType.OUT]: ACTIVITY_KIND_LOOKS[ActivityKind.OUT],
    [StockMovementType.ADJUSTMENT]:
      ACTIVITY_KIND_LOOKS[ActivityKind.ADJUSTMENT],
    [StockMovementType.DAMAGED]: ACTIVITY_KIND_LOOKS[ActivityKind.DAMAGED],
  }),
);

// Damaged goods ("Malli i dëmtuar"): anyone reports them with photos, the
// stock manager decides what happens.

/** At most this many photos per damage report. */
export const DAMAGE_MAX_PHOTOS = 6;

export const DAMAGE_LOCATIONS: Record<
  DamageLocation,
  {
    /** In a table cell or chip: "Në pranim". */
    short: string;
    label: string;
    /** "(në depo)" in a sentence: "2 copë X të dëmtuara (në depo)". */
    phrase: string;
    /** One sentence under the choice in the report form. */
    description: string;
    icon: Icon;
  }
> = {
  [DamageLocation.ARRIVAL]: {
    short: 'Në pranim',
    label: 'Në pranim (nga dërgesa)',
    phrase: 'në pranim',
    description: 'Malli erdhi i dëmtuar me dërgesë.',
    icon: IconPackageImport,
  },
  [DamageLocation.WAREHOUSE]: {
    short: 'Në depo',
    label: 'Në depo',
    phrase: 'në depo',
    description: 'U gjet i dëmtuar në raft ose në depo.',
    icon: IconBuildingWarehouse,
  },
  [DamageLocation.TRANSPORT]: {
    short: 'Në transport',
    label: 'Gjatë transportit',
    phrase: 'gjatë transportit',
    description: 'U dëmtua rrugës për te objekti.',
    icon: IconTruck,
  },
  [DamageLocation.SITE]: {
    short: 'Në objekt',
    label: 'Në objekt',
    phrase: 'në objekt',
    description: 'U gjet i dëmtuar te klienti, në projekt.',
    icon: IconHomeBolt,
  },
};

/** ARRIVAL and WAREHOUSE: the units are still the warehouse's. */
export const DAMAGE_AFFECTS_STOCK: Record<DamageLocation, boolean> = {
  [DamageLocation.ARRIVAL]: true,
  [DamageLocation.WAREHOUSE]: true,
  [DamageLocation.TRANSPORT]: false,
  [DamageLocation.SITE]: false,
};

export const DAMAGE_STATUS_LOOKS: Record<DamageStatus, StatusLook> = {
  [DamageStatus.REPORTED]: {
    label: 'Pret vendimin',
    tone: 'warning',
    icon: IconClock,
  },
  [DamageStatus.REPAIRED]: {
    label: 'U riparua',
    tone: 'success',
    icon: IconTool,
  },
  [DamageStatus.RETURNED]: {
    label: 'Kthehet te furnitori',
    tone: 'info',
    icon: IconArrowBackUp,
  },
  [DamageStatus.WRITTEN_OFF]: {
    label: 'Shkruar si humbje',
    tone: 'danger',
    icon: IconTrashX,
  },
};

/** The pills above the reports: waiting first, then all, then decisions. */
export const DAMAGE_FILTERS: {
  value: ListFilter<DamageStatus>;
  label: string;
}[] = [
  { value: DamageStatus.REPORTED, label: 'Pret vendimin' },
  { value: 'ALL', label: 'Të gjitha' },
  ...[
    DamageStatus.REPAIRED,
    DamageStatus.RETURNED,
    DamageStatus.WRITTEN_OFF,
  ].map((value) => ({ value, label: DAMAGE_STATUS_LOOKS[value].label })),
];

/** What the damaged-goods tab is for (its empty state says it). */
const DAMAGE_INTRO =
  'Këtu shihni mallin që është gjetur i dëmtuar, me foto, dhe çka u vendos për të.';

/** The three small tiles atop "Malli i dëmtuar". */
export const DAMAGE_SUMMARY_LABELS = {
  waiting: 'Presin vendim',
  unitsOut: 'Copë jashtë stokut',
  decidedThisMonth: 'Vendosur këtë muaj',
  total: 'Raporte gjithsej',
} as const;

/** The words of the damaged-goods table, its toolbar and detail drawer. */
export const DAMAGE_TEXT = {
  reportShort: 'Raporto dëm',
  search: 'Kërko produkt, kod, person, projekt…',
  searchLabel: 'Kërko te raportet',
  anyLocation: 'Çdo vend',
  locationLabel: 'Ku u gjet',
  details: 'Shiko detajet',
  noMatch: 'Asnjë raport nuk përputhet me kërkimin.',
  columns: {
    product: 'Produkti',
    quantity: 'Sasia',
    location: 'Ku u gjet',
    source: 'Burimi',
    reporter: 'Raportoi',
    status: 'Statusi',
  },
  noSource: '—',
  drawerFacts: 'Të dhënat',
  description: 'Përshkrimi',
  timeline: 'Historiku',
  decisionQuestion: 'Çka bëhet me mallin?',
  noPhotos: 'Pa foto të dëmit',
  productPhoto: 'Foto e produktit',
  waitingStep: 'Pret vendimin e menaxherit',
} as const;

/** The line on a waiting report saying what it does to the stock. */
export const DAMAGE_STOCK_IMPACT: Record<'out' | 'none', StatusLook> = {
  out: {
    label: 'Jashtë stokut derisa të vendoset',
    tone: 'danger',
    icon: IconPackageOff,
  },
  none: {
    label: 'S’e prek stokun e depos',
    tone: 'neutral',
    icon: IconPackage,
  },
};

/** The empty list, per filter: a title and what to do. */
export const DAMAGE_EMPTY: Record<
  ListFilter<DamageStatus>,
  { title: string; text: string; icon: Icon }
> = {
  [DamageStatus.REPORTED]: {
    icon: IconCircleCheck,
    title: 'Asnjë raport nuk pret vendim',
    text: 'Gjithçka është vendosur. Kur dikush gjen mall të dëmtuar, raporti del këtu.',
  },
  ALL: {
    icon: IconAlertOctagon,
    title: 'Ende nuk ka mall të dëmtuar',
    text: `${DAMAGE_INTRO} Kur gjeni diçka të dëmtuar, bëni disa foto dhe raportojeni.`,
  },
  [DamageStatus.REPAIRED]: {
    icon: IconTool,
    title: 'Asnjë i riparuar',
    text: 'Malli që riparohet dhe kthehet në stok del këtu.',
  },
  [DamageStatus.RETURNED]: {
    icon: IconArrowBackUp,
    title: 'Asnjë i kthyer te furnitori',
    text: 'Malli që i kthehet furnitorit del këtu.',
  },
  [DamageStatus.WRITTEN_OFF]: {
    icon: IconTrashX,
    title: 'Asnjë i shkruar si humbje',
    text: 'Malli që nuk përdoret më del këtu.',
  },
};

/** The three parts of "Raporto mall të dëmtuar", in order. */
export const DAMAGE_REPORT_STEPS = [
  'Produkti',
  'Sasia dhe vendi',
  'Përshkrimi',
  'Fotot',
] as const;

/**
 * The three choices of "Vendos", each with what happens to the stock:
 * `stock` when the units lie in the warehouse, `away` when they had left.
 */
export const DAMAGE_DECISIONS: {
  value: DamageDecision;
  stock: string;
  away: string;
  /** The note is required (it goes into the movement). */
  needsNote: boolean;
}[] = [
  {
    value: DamageStatus.REPAIRED,
    stock: 'Copat kthehen në stok dhe mund të merren përsëri.',
    away: 'Shënohet që u riparua. Stoku në depo nuk ndryshon.',
    needsNote: false,
  },
  {
    value: DamageStatus.RETURNED,
    stock: 'Copat dalin nga depoja dhe i kthehen furnitorit.',
    away: 'Shënohet që i kthehen furnitorit. Stoku në depo nuk ndryshon.',
    needsNote: true,
  },
  {
    value: DamageStatus.WRITTEN_OFF,
    stock: 'Copat dalin nga depoja si humbje. Nuk përdoren më.',
    away: 'Shënohet si humbje. Stoku në depo nuk ndryshon.',
    needsNote: true,
  },
];

export const SHIPMENT_STATUS_LOOKS: Record<ShipmentStatus, StatusLook> = {
  [ShipmentStatus.IN_TRANSIT]: {
    label: 'Në rrugë',
    tone: 'info',
    icon: IconTruckDelivery,
  },
  [ShipmentStatus.RECEIVED]: {
    label: 'Arriti',
    tone: 'success',
    icon: IconCircleCheck,
  },
  [ShipmentStatus.CANCELLED]: {
    label: 'Anuluar',
    tone: 'neutral',
    icon: IconBan,
  },
};

/**
 * A login's role (set on "Përdoruesit"): it decides the menu and what one
 * may do, in the whole app, not only in the stock.
 */
export const STOCK_ROLE_LABELS: Record<StockRole, string> = {
  [StockRole.ADMIN]: 'Administrator',
  [StockRole.MANAGER]: 'Menaxher i stokut',
  [StockRole.REQUESTER]: 'Punonjës',
  [StockRole.VIEWER]: 'Vetëm shikim',
};

export const STOCK_ROLE_DESCRIPTIONS: Record<StockRole, string> = {
  [StockRole.ADMIN]:
    'Bën gjithçka: projektet, stoku, financat, dhe shton përdorues.',
  [StockRole.MANAGER]:
    'Sheh vetëm Sot, Raportin javor dhe Stokun. Miraton kërkesat, shton mall dhe numëron stokun.',
  [StockRole.REQUESTER]:
    'Sheh projektet dhe punën e ditës, kërkon material nga stoku.',
  [StockRole.VIEWER]: 'Sheh, por nuk ndryshon asgjë në stok.',
};

export const STOCK_ROLE_OPTIONS = optionsOf(STOCK_ROLE_LABELS);

export const IMPORT_ACTION_LOOKS: Record<ImportAction, StatusLook> = {
  CREATE: { label: 'Produkt i ri', tone: 'success', icon: IconCircleCheck },
  UPDATE: {
    label: 'Do të ndryshohet',
    tone: 'info',
    icon: IconArrowDownRight,
  },
  SKIP: { label: 'Pa ndryshim', tone: 'neutral', icon: IconBan },
};

/**
 * The stock page's six tabs, one per kind of thing: the products, the
 * requests, what is coming to the (customs) depot, what goes straight to
 * a site, what is damaged and the history. The day's
 * to-dos are on "Sot"; the guide and the roles open from the header.
 */
export const STOCK_TABS: {
  value: StockTab;
  label: string;
  icon: Icon;
  /** One sentence under the page title while the tab is open. */
  intro: string;
}[] = [
  {
    value: 'products',
    label: 'Produktet',
    icon: IconPackages,
    intro:
      'Sa ka në depo dhe sa mund të merren. Klikoni një produkt për ta hapur.',
  },
  {
    value: 'requests',
    label: 'Kërkesat',
    icon: IconHandFinger,
    intro: 'Kush kërkoi material, për cilin projekt dhe çka u vendos.',
  },
  {
    value: 'shipments',
    label: 'Malli që vjen',
    icon: IconTruckDelivery,
    intro:
      'Porositë që janë rrugës për në depon doganore dhe kur pritet të arrijnë.',
  },
  {
    value: 'site',
    label: 'Direkt në terren',
    icon: IconMapPin,
    intro:
      'Malli që shkon drejt e në projekt, pa hyrë në depo. Nuk llogaritet si stok; arritjen e konfirmon menaxheri i projektit.',
  },
  {
    value: 'damaged',
    label: 'Dëmtuar',
    icon: IconAlertOctagon,
    intro: DAMAGE_INTRO,
  },
  {
    value: 'movements',
    label: 'Historiku',
    icon: IconHistory,
    intro: 'Çdo gjë që hyri ose doli nga depoja: kur, sa dhe kush.',
  },
];

/** How often the header bell asks for new notifications. */
export const NOTIFICATIONS_POLL_MS = 30_000;

// Spreadsheet import. Headers are matched without case or accents, so
// "Njësia", "njesia" and "Unit" all land on `unit`.
export const IMPORT_MAX_ROWS = 1000;

export const IMPORT_COLUMNS: ({
  /** The template's header. */
  header: string;
  aliases: string[];
  required?: true;
} & (
  | { field: ImportTextField; numeric?: undefined }
  | { field: ImportNumberField; numeric: true }
))[] = [
  { field: 'sku', header: 'Kodi', aliases: ['sku', 'kodi'], required: true },
  { field: 'name', header: 'Emri', aliases: ['name'], required: true },
  {
    field: 'category',
    header: 'Kategoria',
    aliases: ['category'],
    required: true,
  },
  { field: 'unit', header: 'Njësia', aliases: ['unit'] },
  {
    field: 'quantity',
    header: 'Sasia',
    aliases: ['quantity', 'qty', 'stoku'],
    numeric: true,
  },
  {
    field: 'minQuantity',
    header: 'Minimumi',
    aliases: ['min', 'minimum', 'minquantity'],
    numeric: true,
  },
  { field: 'warehouse', header: 'Depo', aliases: ['depoja', 'warehouse'] },
  { field: 'location', header: 'Lokacioni', aliases: ['location'] },
  { field: 'packaging', header: 'Paketimi', aliases: ['packaging'] },
  { field: 'supplier', header: 'Furnitori', aliases: ['supplier'] },
  {
    field: 'unitCost',
    header: 'Kosto',
    aliases: ['kostoja', 'cost', 'unitcost'],
    numeric: true,
  },
  {
    field: 'salePrice',
    header: 'Çmimi',
    aliases: ['price', 'saleprice'],
    numeric: true,
  },
];

/** Example rows of the downloadable template, one per header above. */
export const IMPORT_TEMPLATE_ROWS: string[][] = [
  [
    'PNL-JA-550',
    'JA Solar 550 W Mono',
    'Panel',
    'copë',
    '120',
    '100',
    'Depoja Prishtinë',
    'Rreshti 1–4',
    'Paletë 36 copë',
    'JA Solar',
    '95',
    '125',
  ],
  [
    'KBL-DC-6',
    'Kabllo solare DC 6 mm²',
    'Kabllo',
    'm',
    '3200',
    '1000',
    'Depoja Prishtinë',
    'Rafti C',
    'Rrotull 500 m',
    'Furnitor i panjohur',
    '0.8',
    '1.2',
  ],
];

// The "Ndihmë" tab: short guides in numbered steps, then the words used.
const A = STOCK_ACTIONS;
const q = (text: string) => `«${text}»`;

export const STOCK_HELP_GUIDES: {
  title: string;
  /** Who does it, in words. */
  who: string;
  steps: string[];
}[] = [
  {
    title: 'Si të kërkoni material për një projekt',
    who: 'Për instaluesit dhe kushdo që merr material nga depoja.',
    steps: [
      `Shtypni butonin ${q(A.request)}, lart në faqe.`,
      'Zgjidhni produktin që ju duhet.',
      'Shkruani sa copë (ose metra) ju duhen.',
      'Zgjidhni projektin për të cilin është materiali.',
      `Shtypni ${q('Dërgo kërkesën')}. Menaxheri i stokut merr njoftim.`,
      'Kur menaxheri e miraton, materiali është i zënë për ju. Merreni në depo.',
    ],
  },
  {
    title: 'Si t’i përgjigjeni një kërkese',
    who: 'Për menaxherin e stokut.',
    steps: [
      `Hapni ${q('Sot')} ose tabin ${q('Kërkesat')}: aty janë kërkesat e reja.`,
      `Nëse jeni dakord, shtypni ${q(A.approve)}. Materiali zihet për atë projekt.`,
      `Nëse nuk jeni dakord, shtypni ${q(A.reject)} dhe shkruani arsyen.`,
      `Kur personi e merr materialin nga depoja, shtypni ${q(A.issue)}.`,
    ],
  },
  {
    title: 'Kur arrin mall i ri në depo',
    who: 'Për menaxherin e stokut.',
    steps: [
      `Malli që vjen nga jashtë (${q('Malli që vjen')}) e shënon admini me ${q(A.receive)}; ju merrni njoftim dhe malli hyn në depo vetë.`,
      `Për mall tjetër shtypni ${q(A.stockIn)}.`,
      'Zgjidhni produktin dhe shkruani sa erdhën.',
      `Shtypni ${q('Shto në stok')}.`,
    ],
  },
  {
    title: 'Numërimi i depos (një herë në muaj)',
    who: 'Për menaxherin e stokut.',
    steps: [
      'Numëroni me dorë sa ka në raft.',
      `Te produkti shtypni ${q(A.count)}.`,
      'Shkruani sa numëruat dhe pse ndryshon (p.sh. 2 copë të dëmtuara).',
      `Shtypni ${q('Ruaj numërimin')}. Aplikacioni e rregullon stokun.`,
    ],
  },
  {
    title: 'Kur gjeni mall të dëmtuar',
    who: 'Për këdo që e gjen: në pranim, në depo, rrugës ose në objekt.',
    steps: [
      `Shtypni ${q(A.reportDamage)} (te ${q(A.more)} ose te produkti).`,
      'Zgjidhni produktin, shkruani sa copë janë dhe ku u gjetën.',
      'Shkruani çka është dëmtuar dhe bëni disa foto.',
      `Shtypni ${q('Dërgo raportin')}. Menaxheri i stokut merr njoftim.`,
      `Menaxheri shtyp ${q(A.decideDamage)}: riparohet, i kthehet furnitorit ose shkruhet si humbje.`,
    ],
  },
];

export const STOCK_GLOSSARY: { term: string; meaning: string }[] = [
  {
    term: STOCK_TERMS.free,
    meaning:
      'Sa mund të merren tani. Kjo është shifra që ju duhet më së shumti.',
  },
  {
    term: STOCK_TERMS.inStock,
    meaning: 'Sa ka fizikisht në depo, bashkë me ato që janë të zëna.',
  },
  {
    term: STOCK_TERMS.reserved,
    meaning:
      'Janë në depo, por janë miratuar për një projekt dhe presin të merren.',
  },
  {
    term: STOCK_TERMS.minQuantity,
    meaning:
      'Kur mbeten më pak se kaq, aplikacioni lajmëron që duhet porositur.',
  },
  {
    term: STOCK_TERMS.requested,
    meaning: 'Dikush i ka kërkuar dhe menaxheri ende nuk është përgjigjur.',
  },
  {
    term: STOCK_TERMS.inTransit,
    meaning: 'Janë porositur dhe janë rrugës për në depo.',
  },
  {
    term: STOCK_TERMS.damaged,
    meaning:
      'Janë në depo, por janë raportuar të dëmtuara dhe presin vendimin e menaxherit. Nuk mund të merren.',
  },
  {
    term: ACTIVITY_KIND_LOOKS[ActivityKind.IN].label,
    meaning: 'Malli erdhi dhe u shtua në depo.',
  },
  {
    term: ACTIVITY_KIND_LOOKS[ActivityKind.OUT].label,
    meaning: 'Dikush e mori materialin për një projekt.',
  },
  {
    term: ACTIVITY_KIND_LOOKS[ActivityKind.ADJUSTMENT].label,
    meaning: 'Stoku u rregullua sipas numërimit me dorë.',
  },
];

/**
 * How long a request may wait before it shows: amber from `warnDays`,
 * red from `lateDays`. Sot's "Për miratim" tile counts the red ones, so
 * the tile and the rows always agree.
 */
export const REQUEST_AGE = { warnDays: 5, lateDays: 10 } as const;

/** Ran out or below its minimum: listed under "Mungesat", counted on Sot. */
export const isShort = (product: Pick<IStockProduct, 'status'>) =>
  product.status !== StockStatus.OK;

/**
 * Whether the free stock covers `quantity`. Unknown (products not loaded)
 * counts as enough: the API refuses it anyway when it isn't.
 */
export const isEnough = (free: number | null | undefined, quantity: number) =>
  free == null || free >= quantity;

const API_HINT = 'Kontrolloni internetin dhe rifreskoni faqen.';

/** What each block says when its request fails. */
export const STOCK_LOAD_ERRORS = {
  overview: `Shifrat e stokut nuk u ngarkuan. ${API_HINT}`,
  products: `Produktet nuk u ngarkuan. ${API_HINT}`,
  product: `Produkti nuk u ngarkua. ${API_HINT}`,
  requests: `Kërkesat nuk u ngarkuan. ${API_HINT}`,
  shipments: `Malli që po vjen nuk u ngarkua. ${API_HINT}`,
  activity: `Historiku nuk u ngarkua. ${API_HINT}`,
  users: `Personat nuk u ngarkuan. ${API_HINT}`,
  notifications: `Njoftimet nuk u ngarkuan. ${API_HINT}`,
  damage: `Raportet për mallin e dëmtuar nuk u ngarkuan. ${API_HINT}`,
  movements: `Lëvizjet e stokut nuk u ngarkuan. ${API_HINT}`,
} as const;
