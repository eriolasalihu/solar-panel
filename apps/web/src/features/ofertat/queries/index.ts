import { useQuery } from '@tanstack/react-query';
import { useApiMutation } from '@/api/queries/useApiMutation';
import {
  ofertatApi,
  type AddCostInput,
  type CostGroupInput,
  type CreateOfferInput,
  type OfferDocumentRow,
  type OfertatMe,
  type RecipeInput,
  type SaveLimitsInput,
  type SpecInput,
} from '../api/ofertat';

// Everything of Ofertat lives under ['ofertat', ...]; a write refreshes it all
// (the limits, catalogue and recipes read one another).
const k = (...parts: unknown[]) => ['ofertat', ...parts] as const;
const AFFECTED = [['ofertat']] as const;

const OFF: OfertatMe = {
  enabled: false,
  access: 'NONE',
  can: {
    view: false,
    seeCost: false,
    viewLimits: false,
    prepare: false,
    price: false,
    createPdf: false,
    decide: false,
    editCommercialLimits: false,
    editTechnicalLimits: false,
    editBlockingEffects: false,
    editCatalog: false,
  },
  user: { id: 0, fullName: '' },
};

/**
 * Whether Ofertat is on (the server's OFERTAT_V1) and what this login may
 * do there; once per session. Any error counts as off, so Kalkulo stays.
 */
export function useOfertatMe(enabled = true) {
  const query = useQuery({
    queryKey: k('me'),
    queryFn: ofertatApi.me,
    staleTime: Infinity,
    retry: 1,
    enabled,
  });
  const me = query.data ?? OFF;
  return {
    ...query,
    me,
    /** Known: the flag is on and the module is open to this login. */
    on: me.enabled && me.access !== 'NONE',
    /** Still asking (the menu waits before it swaps Kalkulo). */
    pending: enabled && query.isPending,
  };
}

export const useOfertatLimits = (enabled = true) =>
  useQuery({ queryKey: k('kufijte'), queryFn: ofertatApi.limits, enabled });

export const useSaveLimits = () =>
  useApiMutation({
    mutationFn: (input: SaveLimitsInput) => ofertatApi.saveLimits(input),
    invalidate: AFFECTED,
    successMessage: 'Kufijtë u ruajtën.',
    offerUndo: false,
  });

export const useSaveCostGroups = () =>
  useApiMutation({
    mutationFn: (input: { reason: string; groups: CostGroupInput[] }) =>
      ofertatApi.saveCostGroups(input),
    invalidate: AFFECTED,
    successMessage: 'Grupet e kostos u ruajtën.',
    offerUndo: false,
  });

export const useSaveMountMatrix = () =>
  useApiMutation({
    mutationFn: (input: {
      reason: string;
      rows: { mountType: string; roofType: string; allowed: boolean }[];
    }) => ofertatApi.saveMountMatrix(input),
    invalidate: AFFECTED,
    successMessage: 'Tabela montim – kulm u ruajt.',
    offerUndo: false,
  });

export const useOfertatCatalog = (enabled = true) =>
  useQuery({ queryKey: k('katalogu'), queryFn: ofertatApi.catalog, enabled });

export const useSaveSpec = () =>
  useApiMutation({
    mutationFn: (v: { productId: number; input: SpecInput }) =>
      ofertatApi.saveSpec(v.productId, v.input),
    invalidate: AFFECTED,
    successMessage: 'Vlerat u ruajtën. Konfirmoji kur t’i kesh kontrolluar.',
    offerUndo: false,
  });

export const useConfirmSpec = () =>
  useApiMutation({
    mutationFn: (productId: number) => ofertatApi.confirmSpec(productId),
    invalidate: AFFECTED,
    successMessage: 'Vlerat u konfirmuan.',
    offerUndo: false,
  });

export const useUploadDatasheet = () =>
  useApiMutation({
    mutationFn: (v: { productId: number; file: File }) =>
      ofertatApi.uploadDatasheet(v.productId, v.file),
    invalidate: AFFECTED,
    successMessage: 'Fleta teknike u ngarkua.',
    offerUndo: false,
  });

export const useAddCost = () =>
  useApiMutation({
    mutationFn: (input: AddCostInput) => ofertatApi.addCost(input),
    invalidate: AFFECTED,
    successMessage: 'Kosto u shtua.',
    offerUndo: false,
  });

export const useOfertatRecipes = (enabled = true) =>
  useQuery({ queryKey: k('recetat'), queryFn: ofertatApi.recipes, enabled });

export const useSaveRecipe = () =>
  useApiMutation({
    mutationFn: (v: { id: number | null; input: RecipeInput }) =>
      v.id === null
        ? ofertatApi.createRecipe(v.input)
        : ofertatApi.updateRecipe(v.id, v.input),
    invalidate: AFFECTED,
    successMessage: 'Receta u ruajt. Përdoret pasi të konfirmohet.',
    offerUndo: false,
  });

export const useConfirmRecipe = () =>
  useApiMutation({
    mutationFn: (id: number) => ofertatApi.confirmRecipe(id),
    invalidate: AFFECTED,
    successMessage: 'Receta u konfirmua.',
    offerUndo: false,
  });

// ---------- Phase 2: the offer ----------

export const useOffers = () =>
  useQuery({ queryKey: k('list'), queryFn: ofertatApi.offers });

export const useStartOptions = () =>
  useQuery({ queryKey: k('e-re'), queryFn: ofertatApi.startOptions });

export const useOffer = (id: number) =>
  useQuery({
    queryKey: k('offer', id),
    queryFn: () => ofertatApi.offer(id),
    enabled: Number.isInteger(id) && id > 0,
    // The page holds the draft itself while it is open; no refetch on focus
    // would overwrite what is being typed.
    refetchOnWindowFocus: false,
  });

export const useCreateOffer = () =>
  useApiMutation({
    mutationFn: (input: CreateOfferInput) => ofertatApi.createOffer(input),
    invalidate: [['ofertat', 'list']],
    successMessage: (r) => `Oferta ${r.number} u hap.`,
    offerUndo: false,
  });

export const useUploadOfferDocument = () =>
  useApiMutation({
    mutationFn: (v: {
      id: number;
      kind: OfferDocumentRow['kind'];
      file: File;
    }) => ofertatApi.uploadOfferDocument(v.id, v.kind, v.file),
    invalidate: [['ofertat', 'list']],
    successMessage: (r) => `${r.kindLabel} u ngarkua.`,
    offerUndo: false,
  });

// ---------- Phase 3: approval, PDF, sending, the answer ----------

/** After a step, the offer, its decision page, the list and Sot refresh. */
const afterStep = (id: number) => [
  ['ofertat', 'offer', id],
  ['ofertat', 'decision', id],
  ['ofertat', 'list'],
  ['engineer', 'today'],
];

export const useDecision = (id: number) =>
  useQuery({
    queryKey: k('decision', id),
    queryFn: () => ofertatApi.decision(id),
    enabled: Number.isInteger(id) && id > 0,
  });

export const useSendOffer = (id: number) =>
  useApiMutation({
    mutationFn: (input: Parameters<typeof ofertatApi.sendOffer>[1]) =>
      ofertatApi.sendOffer(id, input),
    invalidate: afterStep(id),
    successMessage: 'U dërgua për miratim. Pronari njoftohet.',
    offerUndo: false,
  });

export const useDecide = (id: number) =>
  useApiMutation({
    mutationFn: (input: Parameters<typeof ofertatApi.decide>[1]) =>
      ofertatApi.decide(id, input),
    invalidate: afterStep(id),
    successMessage: (r) =>
      r.repeated
        ? 'Vendimi ishte dhënë tashmë.'
        : r.status === 'E_KTHYER'
          ? 'Oferta u kthye me komentin tënd.'
          : r.status === 'PRET_MIRATIM'
            ? 'Vendimi u ruajt. Pret pronarin tjetër.'
            : 'Oferta u miratua. PDF-ja u hap.',
    offerUndo: false,
  });

export const useCreatePdf = (id: number) =>
  useApiMutation({
    mutationFn: (versionId: number) => ofertatApi.createPdf(id, versionId),
    invalidate: afterStep(id),
    successMessage: 'Oferta PDF u krijua. Versioni u mbyll.',
    offerUndo: false,
  });

export const useMarkSent = (id: number) =>
  useApiMutation({
    mutationFn: (input: Parameters<typeof ofertatApi.markSent>[1]) =>
      ofertatApi.markSent(id, input),
    invalidate: afterStep(id),
    successMessage: 'U shënua si e dërguar te klienti.',
    offerUndo: false,
  });

export const useClientAnswer = (id: number) =>
  useApiMutation({
    mutationFn: (input: Parameters<typeof ofertatApi.answer>[1]) =>
      ofertatApi.answer(id, input),
    invalidate: afterStep(id),
    successMessage: (r) =>
      r.status === 'E_PRANUAR'
        ? r.needsProject
          ? 'U shënua e pranuar. Lidhe ofertën me një projekt.'
          : 'U shënua e pranuar. Projekti kaloi në fazën 2.'
        : 'U shënua e refuzuar.',
    offerUndo: false,
  });

export const useNewVersion = (id: number) =>
  useApiMutation({
    mutationFn: (versionId: number) => ofertatApi.newVersion(id, versionId),
    invalidate: afterStep(id),
    successMessage: (r) => `Versioni v${r.versionNo} u hap.`,
    offerUndo: false,
  });

export const useCancelOffer = (id: number) =>
  useApiMutation({
    mutationFn: (note: string) => ofertatApi.cancel(id, note),
    invalidate: afterStep(id),
    successMessage: 'Oferta u anulua.',
    offerUndo: false,
  });
