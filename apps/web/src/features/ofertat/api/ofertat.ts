import { apiClient } from '@/api/client';
import type {
  CheckOutcome,
  CostGroupDef,
  CostSource as EngineCostSource,
  GuardSummary,
  InverterSpec,
  PanelSpec,
  Route,
} from '../shared/ofertat-engine';
import type {
  OfferContext,
  OfferDraft,
  StockInfo,
} from '../shared/ofertat-offer';

// Ofertat (docs/ofertat/OFERTAT-SPEC.md), phase 1: who I am, the limits
// ("Kufijtë e rojës"), the catalogue and the recipes. Every route but /me
// answers 404 while the server's OFERTAT_V1 is off.

export type OfertatAccess =
  | 'PRONAR'
  | 'ADMIN'
  | 'KRYESOR'
  | 'INXHINIER'
  | 'FINANCA'
  | 'LOGJISTIKA'
  | 'NONE';

export type OfertatCapability =
  | 'view'
  | 'seeCost'
  | 'viewLimits'
  | 'prepare'
  | 'price'
  | 'createPdf'
  | 'decide'
  | 'editCommercialLimits'
  | 'editTechnicalLimits'
  | 'editBlockingEffects'
  | 'editCatalog';

export interface OfertatMe {
  enabled: boolean;
  access: OfertatAccess;
  can: Record<OfertatCapability, boolean>;
  user: { id: number; fullName: string };
}

export type GuardEffect = 'WARN' | 'APPROVE' | 'BLOCK';
export type GuardScope = 'KULM' | 'TOKE' | 'ALL';
export type LimitFields = 'range' | 'min' | 'max' | 'value' | 'none';
export type CostRequirement = 'DUHET' | 'SIPAS_RASTIT' | 'JO';

export interface LimitCell {
  ruleId: number;
  min: string | null;
  max: string | null;
  effect: GuardEffect | null;
  active: boolean;
  validFrom: string;
}

export interface LimitRow {
  key: string;
  check: string | null;
  label: string;
  note: string | null;
  tab: 'commercial' | 'technical';
  perType: boolean;
  fields: LimitFields;
  unit: string;
  effects: GuardEffect[];
  kulm: LimitCell | null;
  toke: LimitCell | null;
  all: LimitCell | null;
}

export interface OfertatSettings {
  standardMarginBp: number;
  level1AboveCents: number;
  level2AboveCents: number;
  answerWorkingDays: number;
  costMoveToleranceBp: number;
  estimateEffect: 'none' | 'warn';
  vatBp: number;
  paymentPlans: { key: string; default?: boolean; shares: number[] }[];
  paymentTriggers: string[];
  validityDays: number;
  deliveryWeeks: { weeks: number; note: string };
  workmanshipWarrantyYears: number;
  defaultInclusions: string[];
  defaultExclusionsKulm: string[];
  defaultExclusionsToke: string[];
  offerNumberFormat: string;
  requiredDocuments: Record<'kulm' | 'toke', string[]>;
  panelsPerStringRange: { min: number; max: number };
  roofTypes: { key: string; label: string }[];
  mountTypes: { key: string; label: string; ground: boolean }[];
}

export interface CostGroupRow {
  id: number;
  key: string;
  label: string;
  requiredKulm: CostRequirement;
  requiredToke: CostRequirement;
  bucket: string;
  financaCategoryKey: string | null;
  active: boolean;
}

export interface RoleRow {
  access: OfertatAccess;
  label: string;
  seesCost: string;
  prepares: string;
  approves: string;
  changesLimits: string;
}

export interface LimitsView {
  rows: LimitRow[];
  effectLabels: Record<GuardEffect, string>;
  settings: OfertatSettings;
  documentLabels: Record<string, string>;
  costGroups: CostGroupRow[];
  mountMatrix: { mountType: string; roofType: string; allowed: boolean }[];
  roles: RoleRow[];
  changes: {
    at: string;
    by: string;
    area: string;
    text: string;
    reason: string;
  }[];
  can: {
    editCommercial: boolean;
    editTechnical: boolean;
    editBlocking: boolean;
  };
}

export interface RuleChange {
  key: string;
  scope: GuardScope;
  min?: string | null;
  max?: string | null;
  effect?: GuardEffect | null;
  active?: boolean;
}

export interface SaveLimitsInput {
  reason: string;
  rules?: RuleChange[];
  settings?: Partial<OfertatSettings>;
}

export interface CostGroupInput {
  key?: string;
  label: string;
  requiredKulm: CostRequirement;
  requiredToke: CostRequirement;
  bucket?: string;
  active?: boolean;
}

export type CostSource =
  'PURCHASE' | 'SUPPLIER_QUOTE' | 'CONTRACT' | 'ESTIMATE';

export interface CatalogItem {
  productId: number;
  name: string;
  sku: string;
  kind: 'PANEL' | 'INVERTER';
  spec: PanelSpec | InverterSpec;
  impA: string | null;
  summary: string;
  missing: string[];
  datasheet: { id: number; name: string; url: string } | null;
  confirmed: { at: string; by: string } | null;
}

export interface CostRow {
  id: number;
  productId: number | null;
  serviceKey: string | null;
  name: string;
  sku: string | null;
  category: string | null;
  unitCostCents: number;
  unitCostText: string;
  unit: string;
  source: CostSource;
  costDate: string;
  note: string | null;
  rows: number;
}

export interface CatalogView {
  items: CatalogItem[];
  costs: CostRow[] | null;
  sourceLabels: Record<CostSource, string>;
  can: { edit: boolean; seeCost: boolean };
}

export type SpecInput = Partial<
  Record<string, string | number | boolean | null>
>;

export interface AddCostInput {
  productId?: number | null;
  serviceKey?: string | null;
  label?: string | null;
  unitCost: string;
  unit?: string;
  source: CostSource;
  costDate: string;
  note?: string | null;
}

export type Basis = 'PER_PANEL' | 'PER_INVERTER' | 'PER_KWP' | 'FIXED';
export type ProjectKind = 'KULM' | 'TOKE';

export interface RecipeLine {
  id: number;
  key: string;
  costGroupKey: string;
  groupLabel: string;
  label: string;
  productId: number | null;
  serviceKey: string | null;
  item: string | null;
  basis: Basis;
  basisLabel: string;
  factor: string;
  unit: string;
  leadTimeWeeks: number | null;
}

export interface Recipe {
  id: number;
  name: string;
  projectType: ProjectKind;
  roofType: string | null;
  roofLabel: string | null;
  mountType: string | null;
  mountLabel: string | null;
  reserveBp: number;
  active: boolean;
  confirmed: { at: string; by: string } | null;
  replacesId: number | null;
  isDemo: boolean;
  createdBy: string | null;
  createdAt: string;
  lines: RecipeLine[];
}

export interface RecipesView {
  recipes: Recipe[];
  options: {
    costGroups: { key: string; label: string }[];
    roofTypes: { key: string; label: string }[];
    mountTypes: { key: string; label: string; ground: boolean }[];
    products: { id: number; name: string; sku: string; category: string }[];
    services: { key: string; label: string; unit: string }[];
    basisLabels: Record<Basis, string>;
  };
}

export interface RecipeLineInput {
  costGroupKey: string;
  label: string;
  productId?: number | null;
  serviceKey?: string | null;
  basis: Basis;
  factor: string;
  unit: string;
  leadTimeWeeks?: number | null;
}

export interface RecipeInput {
  name: string;
  projectType: ProjectKind;
  roofType?: string | null;
  mountType?: string | null;
  reservePct: string;
  lines: RecipeLineInput[];
}

const base = '/ofertat';
const get = async <T>(url: string) =>
  (await apiClient.get<T>(`${base}${url}`)).data;
const post = async <T>(url: string, body: object = {}) =>
  (await apiClient.post<T>(`${base}${url}`, body)).data;
const put = async <T>(url: string, body: object = {}) =>
  (await apiClient.put<T>(`${base}${url}`, body)).data;

// ---------- Phase 2: the offer ----------

export type OfferStartKind = 'PROJECT' | 'SIMILAR' | 'ZERO';
/** A stored status (7.1), without the list's derived ones. */
export type OfferStatusKey = Exclude<ListStatus, 'GATI_PER_PDF' | 'E_BLLOKUAR'>;

export type ListStatus =
  | 'DRAFT'
  | 'GATI_PER_PDF'
  | 'E_BLLOKUAR'
  | 'PRET_MIRATIM'
  | 'E_KTHYER'
  | 'E_MIRATUAR'
  | 'E_DERGUAR'
  | 'E_PRANUAR'
  | 'E_REFUZUAR'
  | 'E_SKADUAR'
  | 'E_ANULUAR';

export interface OfferListRow {
  id: number;
  number: string;
  year: number;
  versionNo: number;
  date: string | null;
  siteName: string;
  clientName: string;
  projectType: ProjectKind;
  typeLabel: string;
  kwpText: string;
  priceCents: number | null;
  priceText: string | null;
  perWpText: string | null;
  marginText: string | null;
  route: string;
  roja: string;
  status: ListStatus;
  statusLabel: string;
  contextLine: string;
  validUntil: string | null;
  mine: boolean;
  preparedBy: string;
  cancelled: boolean;
}

export interface OfferCard {
  count: number;
  valueText: string | null;
  note: string;
}

export interface OfferList {
  year: number;
  yearTotal: number;
  cards: Record<'inWork' | 'waiting' | 'ready' | 'atClient', OfferCard>;
  strip: { status: ListStatus; label: string; count: number }[];
  rows: OfferListRow[];
  can: { seeCost: boolean; prepare: boolean };
}

export interface StartOptions {
  projects: {
    id: number;
    code: string;
    title: string;
    stage: string;
    client: string;
    location: string | null;
    visitDate: string | null;
    projectType: ProjectKind;
    roofType: string | null;
    roofLabel: string | null;
    panelCount: number | null;
    gridConsentKw: string | null;
    offerNumber: string | null;
  }[];
  recipes: {
    projectType: ProjectKind;
    roofType: string | null;
    name: string;
  }[];
  offers: {
    id: number;
    number: string;
    clientName: string;
    siteName: string;
    projectType: ProjectKind;
    roofType: string | null;
    typeLabel: string;
    roofLabel: string | null;
    statusLabel: string;
  }[];
  roofTypes: { key: string; label: string }[];
  standardMarginBp: number;
}

export interface CreateOfferInput {
  start: OfferStartKind;
  projectId?: number;
  similarOfferId?: number;
  projectType?: ProjectKind;
  roofType?: string | null;
  panelCount?: number;
}

export interface ProductOption {
  id: number;
  name: string;
  sku: string | null;
  confirmed: boolean;
  panel: PanelSpec | null;
  inverter: InverterSpec | null;
}

export interface OfferDocumentRow {
  id: number;
  kind:
    'STATICS_REPORT' | 'GRID_CONSENT' | 'SOIL_STUDY' | 'OTHER' | 'OFFER_PDF';
  kindLabel: string;
  name: string;
  createdAt: string;
  url: string;
}

export interface ServerRun {
  summary: GuardSummary;
  checks: CheckOutcome[];
}

export interface OfferView {
  offer: {
    id: number;
    number: string;
    status: ListStatus;
    statusLabel: string;
    startKind: OfferStartKind;
    startText: string;
    project: {
      id: number;
      code: string;
      title: string;
      visitDate: string | null;
    } | null;
    copiedFrom: { id: number; number: string } | null;
    validUntil: string | null;
    preparedBy: { id: number; fullName: string };
    typeLabel: string;
  };
  version: {
    id: number;
    versionNo: number;
    lockedAt: string | null;
    updatedAt: string;
  };
  draft: OfferDraft;
  context: OfferContext;
  server: ServerRun;
  recipe: { id: number; name: string; isDemo: boolean } | null;
  options: {
    panels: ProductOption[];
    inverters: ProductOption[];
    roofTypes: { key: string; label: string }[];
    mountTypes: { key: string; label: string; ground: boolean }[];
    paymentPlans: { key: string; default?: boolean; shares: number[] }[];
    paymentTriggers: string[];
    panelsPerStringRange: { min: number; max: number };
    costGroups: CostGroupDef[];
  };
  stock: Record<number, StockInfo>;
  currentCosts: Record<
    string,
    { unitCostCents: number; costSource: EngineCostSource; costDate: string }
  >;
  documents: OfferDocumentRow[];
  owners: { id: number; fullName: string }[];
  can: {
    edit: boolean;
    price: boolean;
    seeCost: boolean;
    temperatures: boolean;
  };
  workflow: OfferWorkflow;
}

export type ApprovalDecision =
  'APPROVED_EXCEPTION' | 'APPROVED_CONDITION' | 'RETURNED';
export type RefusalReason =
  'CMIMI' | 'AFATI' | 'KONKURRENTI' | 'PROJEKTI_U_ANULUA' | 'TJETER';

export interface ApprovalRow {
  id: number;
  level: number;
  askedBy: string;
  askedAt: string;
  /** Only with cost access (A-12). */
  reason: string | null;
  clientExpectsBy: string | null;
  approver: string | null;
  decision: ApprovalDecision | null;
  decisionText: string | null;
  decisionReason: string | null;
  conditionText: string | null;
  decidedAt: string | null;
  validUntil: string | null;
  closedAt: string | null;
}

/** After writing (8.9): approval, PDF, versions, answer, trail, rights. */
export interface OfferWorkflow {
  /** E kthyer: the owner's comment on the version before (null comment: no access). */
  returned: {
    by: string;
    at: string | null;
    versionNo: number | null;
    comment: string | null;
  } | null;
  approvals: ApprovalRow[];
  pdf: {
    id: number;
    name: string;
    createdAt: string;
    url: string;
    sentTo: string | null;
    sentAt: string | null;
    sentBy: string | null;
  } | null;
  versions: {
    id: number;
    versionNo: number;
    date: string | null;
    priceText: string | null;
    perWpText: string | null;
    marginText: string | null;
    roja: string;
    route: Route | null;
    state: string;
    current: boolean;
  }[];
  answer: {
    answer: 'ACCEPTED' | 'REFUSED';
    answeredOn: string | null;
    refusalReason: RefusalReason | null;
    refusalText: string | null;
    note: string | null;
  } | null;
  events: {
    id: number;
    at: string;
    actor: string;
    roja: boolean;
    kind: string;
    text: string;
  }[];
  projects: { id: number; code: string; title: string; stage: string }[];
  route: Route;
  can: {
    send: boolean;
    createPdf: boolean;
    markSent: boolean;
    answer: boolean;
    newVersion: boolean;
    cancel: boolean;
    decide: boolean;
    seeDecision: boolean;
  };
}

/** The owner's decision page (8.7). */
export interface DecisionView {
  offer: {
    id: number;
    number: string;
    status: OfferStatusKey;
    statusLabel: string;
    siteName: string;
    clientName: string;
    typeLabel: string;
    roofLabel: string | null;
    validUntil: string | null;
  };
  version: { id: number; versionNo: number };
  isDemo: boolean;
  numbers: {
    kwpText: string;
    priceText: string;
    perWpText: string;
    marginText: string;
    discountText: string;
    profitText: string;
    costText: string;
    costPerWpText: string;
  };
  sentBy: { id: number; fullName: string };
  sentAt: string;
  reason: string;
  clientExpectsBy: string | null;
  checks: {
    key: string;
    title: string;
    result: CheckOutcome['result'];
    valueText: string;
    limitText: string;
    message: string;
  }[];
  passing: { count: number; technical: number };
  costRows: {
    key: string;
    label: string;
    cents: number;
    costText: string;
    perWpText: string;
    shareText: string;
  }[];
  similar: {
    id: number;
    number: string;
    siteName: string;
    kwpText: string;
    perWpText: string | null;
    marginText: string | null;
    statusLabel: string;
  }[];
  whatIf: {
    passingText: string | null;
    differenceText: string | null;
    costCutText: string | null;
    standardText: string;
    floorText: string | null;
  };
  who: {
    level: number;
    rule: string;
    waitingSince: string;
    deadline: string;
    late: boolean;
    answerWorkingDays: number;
  };
  approvals: {
    id: number;
    level: number;
    approver: { id: number; fullName: string } | null;
    decision: ApprovalDecision | null;
    decisionText: string | null;
    decisionReason: string | null;
    conditionText: string | null;
    decidedAt: string | null;
    closedAt: string | null;
  }[];
  can: { decide: boolean };
  whyNot: string | null;
  validNote: string;
}

export interface SaveOfferResult {
  version: { id: number; updatedAt: string };
  status: ListStatus;
  server: ServerRun;
}

export const ofertatApi = {
  me: () => get<OfertatMe>('/me'),
  limits: () => get<LimitsView>('/kufijte'),
  saveLimits: (input: SaveLimitsInput) =>
    put<{ changed: string[] }>('/kufijte', input),
  saveCostGroups: (input: { reason: string; groups: CostGroupInput[] }) =>
    put<{ changed: string[] }>('/kufijte/grupet', input),
  saveMountMatrix: (input: {
    reason: string;
    rows: { mountType: string; roofType: string; allowed: boolean }[];
  }) => put<{ changed: string[] }>('/kufijte/montimi', input),
  catalog: () => get<CatalogView>('/katalogu'),
  saveSpec: (productId: number, input: SpecInput) =>
    put<{ productId: number; changed: number }>(
      `/katalogu/${productId}/vlerat`,
      input,
    ),
  confirmSpec: (productId: number) =>
    post<unknown>(`/katalogu/${productId}/konfirmo`),
  uploadDatasheet: async (productId: number, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return (
      await apiClient.post<{ id: number }>(
        `${base}/katalogu/${productId}/fleta`,
        form,
      )
    ).data;
  },
  addCost: (input: AddCostInput) =>
    post<{ id: number }>('/katalogu/kostot', input),
  recipes: () => get<RecipesView>('/recetat'),
  createRecipe: (input: RecipeInput) => post<{ id: number }>('/recetat', input),
  updateRecipe: (id: number, input: RecipeInput) =>
    put<{ id: number }>(`/recetat/${id}`, input),
  confirmRecipe: (id: number) => post<unknown>(`/recetat/${id}/konfirmo`),
  offers: () => get<OfferList>(''),
  startOptions: () => get<StartOptions>('/e-re'),
  createOffer: (input: CreateOfferInput) =>
    post<{ id: number; number: string }>('', input),
  offer: (id: number) => get<OfferView>(`/${id}`),
  saveOffer: (
    id: number,
    versionId: number,
    draft: OfferDraft,
    baseUpdatedAt?: string,
  ) => put<SaveOfferResult>(`/${id}`, { versionId, draft, baseUpdatedAt }),
  sendOffer: (
    id: number,
    input: {
      versionId: number;
      reason: string;
      clientExpectsBy: string | null;
      acceptCondition: boolean;
    },
  ) => post<{ status: OfferStatusKey }>(`/${id}/dergo`, input),
  decision: (id: number) => get<DecisionView>(`/${id}/vendimi`),
  decide: (
    id: number,
    input: {
      versionId: number;
      decision: ApprovalDecision;
      reason: string;
      condition: string | null;
    },
  ) =>
    post<{ status: OfferStatusKey; repeated: boolean }>(
      `/${id}/vendimi`,
      input,
    ),
  /** The PDF as it would be now (not stored), as a blob URL. */
  previewPdf: async (id: number) => {
    const res = await apiClient.get<Blob>(`${base}/${id}/pdf-preview`, {
      responseType: 'blob',
    });
    return URL.createObjectURL(res.data);
  },
  createPdf: (id: number, versionId: number) =>
    post<{ documentId: number; repeated: boolean }>(`/${id}/pdf`, {
      versionId,
    }),
  markSent: (id: number, input: { sentTo: string; sentOn: string | null }) =>
    post<{ status: OfferStatusKey }>(`/${id}/derguar`, input),
  answer: (
    id: number,
    input: {
      answer: 'ACCEPTED' | 'REFUSED';
      answeredOn: string | null;
      refusalReason: RefusalReason | null;
      note: string | null;
      projectId: number | null;
    },
  ) =>
    post<{
      status: OfferStatusKey;
      projectId: number | null;
      needsProject: boolean;
    }>(`/${id}/pergjigjja`, input),
  newVersion: (id: number, versionId: number) =>
    post<{ versionId: number; versionNo: number }>(`/${id}/version-i-ri`, {
      versionId,
    }),
  cancel: (id: number, note: string) =>
    post<{ status: OfferStatusKey }>(`/${id}/anulo`, { note }),
  uploadOfferDocument: async (
    id: number,
    kind: OfferDocumentRow['kind'],
    file: File,
  ) => {
    const form = new FormData();
    form.append('kind', kind);
    form.append('file', file);
    return (
      await apiClient.post<OfferDocumentRow>(`${base}/${id}/dokumentet`, form)
    ).data;
  },
};
