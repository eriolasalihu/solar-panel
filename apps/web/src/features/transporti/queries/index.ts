import { useQuery } from '@tanstack/react-query';
import { useApiMutation } from '@/api/queries/useApiMutation';
import {
  transportiApi,
  type AskInput,
  type CloseInput,
  type DepotTripInput,
  type MissingOutcome,
  type LoadInput,
  type PackingInput,
  type PhotoKind,
  type PlanInput,
  type ReceiveInput,
  type ReturnInput,
  type SiteInput,
  type TransportiMe,
  type VehicleInput,
} from '../api/transporti';

// Everything of Transporti lives under ['transporti', ...]; a write
// refreshes all of it, and the stock (a request reserves, loading takes
// out). The project's own tabs read the stock too.
const k = (...parts: unknown[]) => ['transporti', ...parts] as const;
const AFFECTED = [['transporti'], ['stock']] as const;

const OFF: TransportiMe = {
  enabled: false,
  can: {
    view: false,
    ask: false,
    plan: false,
    load: false,
    editSite: false,
    editPacking: false,
    seeCost: false,
    receiveOwn: false,
  },
  user: { id: 0, fullName: '' },
};

/**
 * Whether Transporti is on (the server's TRANSPORTI_V1) and what this login
 * may do; once per session. Any error counts as off: no tab, no Sot cards.
 */
export function useTransportiMe() {
  const query = useQuery({
    queryKey: k('me'),
    queryFn: transportiApi.me,
    staleTime: Infinity,
    retry: 1,
  });
  const me = query.data ?? OFF;
  return { ...query, me, on: me.enabled && me.can.view };
}

export const useProjectTransport = (projectId: number, enabled = true) =>
  useQuery({
    queryKey: k('project', projectId),
    queryFn: () => transportiApi.project(projectId),
    enabled,
  });

/** Besi's board (Stoku → Transporti). */
export const useTransportBoard = (enabled: boolean) =>
  useQuery({
    queryKey: k('board'),
    queryFn: transportiApi.board,
    enabled,
    refetchInterval: 60_000,
  });

export const useVehicles = (enabled: boolean, all = false) =>
  useQuery({
    queryKey: k('vehicles', all),
    queryFn: () => transportiApi.vehicles(all),
    enabled,
  });

/** "Kërkesë e re": the projects one may ask for. */
export const useTransportProjects = (q: string, enabled: boolean) =>
  useQuery({
    queryKey: k('projects', q),
    queryFn: () => transportiApi.projects(q),
    enabled,
    staleTime: 30_000,
  });

export const useTransportCatalog = (projectId: number, enabled: boolean) =>
  useQuery({
    queryKey: k('catalog', projectId),
    queryFn: () => transportiApi.catalog(projectId),
    enabled,
  });

export const useTrip = (id: number | null) =>
  useQuery({
    queryKey: k('trip', id),
    queryFn: () => transportiApi.trip(id!),
    enabled: id !== null,
  });

export const useRequestForPlan = (id: number | null) =>
  useQuery({
    queryKey: k('plan', id),
    queryFn: () => transportiApi.requestForPlan(id!),
    enabled: id !== null,
  });

export const useTransportSot = (enabled: boolean) =>
  useQuery({
    queryKey: k('sot'),
    queryFn: transportiApi.sot,
    enabled,
    refetchInterval: 60_000,
  });

export const useSaveSite = (projectId: number) =>
  useApiMutation({
    mutationFn: (input: SiteInput) => transportiApi.saveSite(projectId, input),
    invalidate: AFFECTED,
    successMessage: 'U ruajt si pranohet materiali në objekt.',
    offerUndo: false,
  });

export const useAskTransport = (projectId: number) =>
  useApiMutation({
    mutationFn: (input: AskInput) => transportiApi.ask(projectId, input),
    invalidate: AFFECTED,
    successMessage: (r) =>
      `${r.request.number} u dërgua. Materiali u rezervua dhe pret planin e Besit.`,
    offerUndo: false,
  });

export const useAskReturn = (projectId: number) =>
  useApiMutation({
    mutationFn: (input: ReturnInput) =>
      transportiApi.askReturn(projectId, input),
    invalidate: AFFECTED,
    successMessage: (r) =>
      `${r.number} u dërgua. Besi e bashkon me një kamion që shkon atje.`,
    offerUndo: false,
  });

export const useSaveVehicle = () =>
  useApiMutation({
    mutationFn: (v: { id: number | null; input: VehicleInput }) =>
      transportiApi.saveVehicle(v.id, v.input),
    invalidate: AFFECTED,
    successMessage: 'Automjeti u ruajt.',
    offerUndo: false,
  });

export const useJoinTrip = () =>
  useApiMutation({
    mutationFn: (v: { requestId: number; transportId: number }) =>
      transportiApi.join(v.requestId, v.transportId),
    invalidate: AFFECTED,
    successMessage: (t) => `U bashkua me ${t.number}.`,
    offerUndo: false,
  });

export const useReceiveReturn = () =>
  useApiMutation({
    mutationFn: (v: {
      id: number;
      lines: { lineId: number; quantity: number }[];
    }) => transportiApi.receiveReturn(v.id, v.lines),
    invalidate: AFFECTED,
    successMessage: 'Kthimi u numërua në depo.',
    offerUndo: false,
  });

export const useCloseTrip = () =>
  useApiMutation({
    mutationFn: (v: { id: number; input: CloseInput }) =>
      transportiApi.close(v.id, v.input),
    invalidate: AFFECTED,
    successMessage: (t) => `${t.number} u mbyll. Kostoja u vu te projekti.`,
    offerUndo: false,
  });

export const useCloseClaim = () =>
  useApiMutation({
    mutationFn: (v: { id: number; resolution: string }) =>
      transportiApi.closeClaim(v.id, v.resolution),
    invalidate: AFFECTED,
    successMessage: 'Ankesa u mbyll.',
    offerUndo: false,
  });

export const useUploadTripPhoto = () =>
  useApiMutation({
    mutationFn: (v: { id: number; kind: PhotoKind; file: File }) =>
      transportiApi.uploadPhoto(v.id, v.kind, v.file),
    invalidate: AFFECTED,
    offerUndo: false,
  });

/** «Kthe material»: the photo of what goes back, on the request. */
export const useUploadRequestPhoto = () =>
  useApiMutation({
    mutationFn: (v: { requestId: number; file: File }) =>
      transportiApi.uploadRequestPhoto(v.requestId, v.file),
    invalidate: AFFECTED,
    offerUndo: false,
  });

/** L4: where every piece of a product is (Stoku). */
export const useProductPlaces = (productId: number | null, enabled: boolean) =>
  useQuery({
    queryKey: k('places', productId),
    queryFn: () => transportiApi.places(productId!),
    enabled: enabled && productId !== null,
  });

/** Stoku → Doganor: the release's Transporti request and trip. */
export const useCustomsLink = (number: string | null, enabled: boolean) =>
  useQuery({
    queryKey: k('customs', number),
    queryFn: () => transportiApi.customsLink(number!),
    enabled: enabled && !!number,
  });

export const useRemoveTripPhoto = () =>
  useApiMutation({
    mutationFn: (photoId: number) => transportiApi.removePhoto(photoId),
    invalidate: AFFECTED,
    offerUndo: false,
  });

export const useAddToRequest = () =>
  useApiMutation({
    mutationFn: (v: { id: number; productId: number; quantity: number }) =>
      transportiApi.addToRequest(v.id, v.productId, v.quantity),
    invalidate: AFFECTED,
    successMessage: 'U shtua te kërkesa dhe u rezervua.',
    offerUndo: false,
  });

export const useCancelRequest = () =>
  useApiMutation({
    mutationFn: (v: { id: number; reason: string }) =>
      transportiApi.cancelRequest(v.id, v.reason),
    invalidate: AFFECTED,
    successMessage: 'Kërkesa u anulua dhe materiali u lirua.',
    offerUndo: false,
  });

export const usePlanTransport = () =>
  useApiMutation({
    mutationFn: (input: PlanInput) => transportiApi.plan(input),
    invalidate: AFFECTED,
    successMessage: (t) =>
      `${t.number} u planifikua. Fletëdërgesa ${t.deliveryNote} u shkrua.`,
    offerUndo: false,
  });

export const useCancelTrip = () =>
  useApiMutation({
    mutationFn: (v: { id: number; reason: string }) =>
      transportiApi.cancelTrip(v.id, v.reason),
    invalidate: AFFECTED,
    successMessage: 'Transporti u anulua. Kërkesat presin një plan të ri.',
    offerUndo: false,
  });

export const useReady = () =>
  useApiMutation({
    mutationFn: (v: { id: number; note?: string | null }) =>
      transportiApi.ready(v.id, v.note),
    invalidate: AFFECTED,
    successMessage: 'U shënua: objekti është gati për pranim.',
    offerUndo: false,
  });

export const useLoadTrip = () =>
  useApiMutation({
    mutationFn: (v: { id: number; input: LoadInput }) =>
      transportiApi.load(v.id, v.input),
    invalidate: AFFECTED,
    successMessage: (t) => `${t.number} u ngarkua dhe doli nga depoja.`,
    offerUndo: false,
  });

export const useReceiveTrip = () =>
  useApiMutation({
    mutationFn: (v: { id: number; input: ReceiveInput }) =>
      transportiApi.receive(v.id, v.input),
    invalidate: AFFECTED,
    successMessage: (t) =>
      t.receipt === 'ME_VEREJTJE'
        ? `${t.number} u pranua me vërejtje. Stoku u njoftua.`
        : `${t.number} u pranua në objekt.`,
    offerUndo: false,
  });

export const useSavePacking = () =>
  useApiMutation({
    mutationFn: (v: { productId: number; input: PackingInput }) =>
      transportiApi.packing(v.productId, v.input),
    invalidate: AFFECTED,
    successMessage: 'Paketimi u ruajt.',
    offerUndo: false,
  });

/** A field reporter's Transporti: only the own site's receipts. */
export function useTransportiField() {
  const { me, ...rest } = useTransportiMe();
  return { ...rest, me, on: me.enabled && !!me.can.receiveOwn };
}

/** «Kërkon vendimin tënd» (Pasqyra, Besi's board). */
export const useTransportDecisions = (enabled: boolean) =>
  useQuery({
    queryKey: k('decisions'),
    queryFn: transportiApi.decisions,
    enabled,
    refetchInterval: 120_000,
  });

/** Terreni: each phase's material. */
export const usePhaseMaterial = (projectId: number, enabled: boolean) =>
  useQuery({
    queryKey: k('phases', projectId),
    queryFn: () => transportiApi.phases(projectId),
    enabled,
  });

export const useCarriers = (enabled: boolean) =>
  useQuery({
    queryKey: k('carriers'),
    queryFn: transportiApi.carriers,
    enabled,
  });

export const useCarrierBills = (enabled: boolean) =>
  useQuery({
    queryKey: k('bills'),
    queryFn: transportiApi.bills,
    enabled,
  });

export const useDepotOptions = (enabled: boolean) =>
  useQuery({
    queryKey: k('depot-options'),
    queryFn: transportiApi.depotOptions,
    enabled,
  });

export const useBounceTrip = () =>
  useApiMutation({
    mutationFn: (v: {
      id: number;
      reason: string;
      extraCents: number | null;
    }) => transportiApi.bounce(v.id, v.reason, v.extraCents),
    invalidate: AFFECTED,
    successMessage: (t) =>
      `${t.number} u shënua «E kthyer». Besi cakton ditën e re.`,
    offerUndo: false,
  });

export const useRescheduleTrip = () =>
  useApiMutation({
    mutationFn: (v: {
      id: number;
      day: string;
      windowFrom: string;
      windowTo: string;
      note?: string | null;
    }) =>
      transportiApi.reschedule(v.id, {
        day: v.day,
        windowFrom: v.windowFrom,
        windowTo: v.windowTo,
        note: v.note,
      }),
    invalidate: AFFECTED,
    successMessage: (t) => `${t.number} merr ditën e re. Marrësit u njoftuan.`,
    offerUndo: false,
  });

export const useSettleMissing = () =>
  useApiMutation({
    mutationFn: (v: {
      lineId: number;
      outcome: MissingOutcome;
      note: string;
    }) => transportiApi.settleMissing(v.lineId, v.outcome, v.note),
    invalidate: AFFECTED,
    successMessage: 'Copat që mungonin u vendosën.',
    offerUndo: false,
  });

export const useMatchBill = () =>
  useApiMutation({
    mutationFn: (v: { billId: number; transportIds: number[] }) =>
      transportiApi.matchBill(v.billId, v.transportIds),
    invalidate: AFFECTED,
    successMessage: 'Transportet u përputhën me faturën.',
    offerUndo: false,
  });

export const useUnmatchBill = () =>
  useApiMutation({
    mutationFn: (transportId: number) => transportiApi.unmatchBill(transportId),
    invalidate: AFFECTED,
    successMessage: 'Transporti u hoq nga fatura.',
    offerUndo: false,
  });

export const useDepotTrip = () =>
  useApiMutation({
    mutationFn: (input: DepotTripInput) => transportiApi.depotTrip(input),
    invalidate: AFFECTED,
    successMessage: (t) =>
      `${t.number} u planifikua. Fletëdërgesa ${t.deliveryNote} u shkrua.`,
    offerUndo: false,
  });
