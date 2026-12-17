import { skipToken, useQuery } from '@tanstack/react-query';
import {
  adjustStock,
  deleteProductDocument,
  getProductDocuments,
  uploadProductDocument,
  getCustomsStock,
  cancelShipment,
  createShipment,
  deliverShipment,
  createStockRequest,
  createDamageReport,
  createWarehouse,
  decideDamageReport,
  decideStockRequest,
  deleteDamageReport,
  deleteStockProductImage,
  getDamageReports,
  getProjectShipments,
  getShipments,
  getStockActivity,
  getStockMovements,
  getStockOverview,
  getStockProduct,
  getSupplierReceipts,
  getProductReservations,
  getStockProducts,
  getStockRequests,
  getWarehouses,
  importStock,
  receiveShipment,
  recordStockIn,
  rejectStockRequest,
  updateShipment,
  setProductSuppliers,
  updateStockProfile,
  uploadStockProductImage,
} from '@/api/services';
import { DAMAGE_STATUS_LOOKS } from '@/config';
import type {
  DamageDecisionPayload,
  DamageReportPayload,
  DamageStatus,
  ImportRow,
  ProductSuppliersPayload,
  IStockProduct,
  MovementFilters,
  ReceiveShipmentPayload,
  ShipmentPayload,
  StockProfilePayload,
} from '@/interfaces';
import { formatQuantity, getApiErrorMessage, pluralize } from '@/utils';
import { useApiMutation } from './useApiMutation';
import { useUploadProgress } from './useUploadProgress';

// Every stock figure (overview, products, requests, ledger) lives under
// 'stock', so one invalidation refreshes the whole workspace. A change may
// also notify someone (low stock, a decided request), so the bell refreshes
// too; changes to product fields refresh the catalogue as well. Requests
// and stock levels decide a project's "Në pritje" status and its alerts
// ("… mungon në stok"), so projects refresh with them; they tick the
// project's "Materiali" list too, and a daily report shows where the
// requests made from it stand, so the field screens refresh as well.
const STOCK = [['stock'], ['notifications'], ['projects'], ['field']] as const;
const STOCK_AND_PRODUCTS = [...STOCK, ['products']] as const;
// Damaged units change what is free on every stock screen, the
// Inxhinieri's included, and a site report lands in the project's history.
const DAMAGE = [...STOCK_AND_PRODUCTS, ['engineer']] as const;
// A photo shows on the stock, the catalogue and the Inxhinieri screens
// (stock list, calculator), but changes no figure.
const PRODUCT_PHOTO = [['stock'], ['products'], ['engineer']] as const;

export const useStockOverview = () =>
  useQuery({ queryKey: ['stock', 'overview'], queryFn: getStockOverview });

const STOCK_PRODUCTS_QUERY = {
  queryKey: ['stock', 'products'],
  queryFn: () => getStockProducts(),
} as const;

export const useStockProducts = (enabled = true) =>
  useQuery({ ...STOCK_PRODUCTS_QUERY, enabled });

// Module-level, so react-query keeps the map until the list changes.
const toProductMap = (products: IStockProduct[]) =>
  new Map(products.map((p) => [p.id, p]));

/** The same products, by id (one lookup per row, e.g. each request's free stock). */
export const useStockProductMap = () =>
  useQuery({ ...STOCK_PRODUCTS_QUERY, select: toProductMap });

/** One product from the shared list (free, in stock, category); undefined until loaded. */
export const useStockProductById = (id: number | null | undefined) => {
  const { data } = useStockProductMap();
  return id == null ? undefined : data?.get(id);
};

/** One product with its latest activity; idle while `id` is null. */
export const useStockProduct = (id: number | null) =>
  useQuery({
    queryKey: ['stock', 'products', id],
    queryFn: id === null ? skipToken : () => getStockProduct(id),
  });

/** «Furnitorët»: pieces per supplier; idle while `id` is null. */
export const useSupplierReceipts = (id: number | null) =>
  useQuery({
    queryKey: ['stock', 'products', id, 'supplier-receipts'],
    queryFn: id === null ? skipToken : () => getSupplierReceipts(id),
  });

/** «Të zëna për projekte»: who holds the product; idle while `id` is null. */
export const useProductReservations = (id: number | null) =>
  useQuery({
    queryKey: ['stock', 'products', id, 'reservations'],
    queryFn: id === null ? skipToken : () => getProductReservations(id),
  });

export const useStockActivity = (params: {
  productId?: number;
  limit?: number;
}) =>
  useQuery({
    queryKey: ['stock', 'activity', params],
    queryFn: () => getStockActivity(params),
  });

/** "Stoku doganor": what was added as customs stock, per product. */
export const useCustomsStock = (enabled = true) =>
  useQuery({
    queryKey: ['stock', 'customs'],
    queryFn: getCustomsStock,
    enabled,
  });

/** The ledger, newest first; idle while `filters` is null. */
export const useStockMovements = (filters: MovementFilters | null) =>
  useQuery({
    queryKey: ['stock', 'movements', filters],
    queryFn: filters === null ? skipToken : () => getStockMovements(filters),
  });

/** Every request, or one project's (shown on its profile). */
export const useStockRequests = (projectId?: number) =>
  useQuery({
    queryKey: ['stock', 'requests', projectId ?? 'all'],
    queryFn: () => getStockRequests({ projectId }),
  });

export const useShipments = (enabled = true) =>
  useQuery({
    queryKey: ['stock', 'shipments'],
    queryFn: getShipments,
    enabled,
  });

/** What is coming straight to this project's site (none: an empty list). */
export const useProjectShipments = (projectId: number) =>
  useQuery({
    queryKey: ['stock', 'shipments', 'project', projectId],
    queryFn: () => getProjectShipments(projectId),
  });

export const useWarehouses = () =>
  useQuery({ queryKey: ['stock', 'warehouses'], queryFn: getWarehouses });

export const useUpdateStockProfile = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: StockProfilePayload;
    }) => updateStockProfile(id, payload),
    invalidate: STOCK_AND_PRODUCTS,
    successMessage: (product) => `Të dhënat e "${product.name}" u ruajtën`,
  });

export const useSetProductSuppliers = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: ProductSuppliersPayload;
    }) => setProductSuppliers(id, payload),
    invalidate: [...STOCK_AND_PRODUCTS, ['suppliers']],
    successMessage: (product) => `Furnitorët e "${product.name}" u ruajtën`,
  });

/** A product's documents (the invoices of what came in, and others). */
export const useProductDocuments = (productId: number | null) =>
  useQuery({
    queryKey: ['stock', 'products', productId, 'documents'],
    queryFn:
      productId === null ? skipToken : () => getProductDocuments(productId),
  });

/** One document onto a product, with its upload progress. */
export function useUploadProductDocument() {
  const { progress, setProgress, reset } = useUploadProgress();
  const mutation = useApiMutation({
    mutationFn: ({
      productId,
      file,
      movementId,
    }: {
      productId: number;
      file: File;
      movementId?: number;
    }) => uploadProductDocument(productId, file, movementId, setProgress),
    onSettled: reset,
    invalidate: [['stock']],
    successMessage: (doc) => `«${doc.name}» u ruajt te produkti`,
  });
  return { ...mutation, progress };
}

export const useDeleteProductDocument = () =>
  useApiMutation({
    mutationFn: deleteProductDocument,
    invalidate: [['stock']],
    successMessage: 'Dokumenti u fshi',
  });

/** The product photo's upload, with its progress (0–100, null when idle). */
export function useUploadStockProductImage() {
  const { progress, setProgress, reset } = useUploadProgress();
  const mutation = useApiMutation({
    mutationFn: ({ id, image }: { id: number; image: File }) =>
      uploadStockProductImage(id, image, setProgress),
    onSettled: reset,
    invalidate: PRODUCT_PHOTO,
    successMessage: (product) => `Fotoja e "${product.name}" u ruajt`,
  });
  return { ...mutation, progress };
}

export const useDeleteStockProductImage = () =>
  useApiMutation({
    mutationFn: deleteStockProductImage,
    invalidate: PRODUCT_PHOTO,
    successMessage: (product) => `Fotoja e "${product.name}" u hoq`,
  });

export const useRecordStockIn = () =>
  useApiMutation({
    mutationFn: recordStockIn,
    // «Ku është materiali» (Transporti's places: Doganor, Depo) too.
    invalidate: [...STOCK_AND_PRODUCTS, ['transporti']],
    successMessage: (m) =>
      `U shtuan ${m.customs ? 'në stokun doganor' : 'në depo'}: ${formatQuantity(m.quantity, m.product.unit)} ${m.product.name}`,
  });

export const useAdjustStock = () =>
  useApiMutation({
    mutationFn: adjustStock,
    invalidate: STOCK_AND_PRODUCTS,
    successMessage: (m) =>
      `Numërimi u ruajt: në depo ka tani ${formatQuantity(m.balanceAfter, m.product.unit)} ${m.product.name}`,
  });

export const useCreateStockRequest = () =>
  useApiMutation({
    mutationFn: createStockRequest,
    invalidate: STOCK,
    successMessage: 'Kërkesa u dërgua. Menaxheri i stokut u njoftua.',
  });

const DECISION_MESSAGES = {
  approve: 'Kërkesa u miratua. Sasia u zu për projektin.',
  issue: 'U shënua që materiali u mor nga depoja',
  cancel: 'Kërkesa u anulua',
} as const;

/** approve / issue / cancel a request. */
export const useDecideStockRequest = () =>
  useApiMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: number;
      action: keyof typeof DECISION_MESSAGES;
    }) => decideStockRequest(id, action),
    // Issuing writes an OUT movement, which changes the product's stock.
    invalidate: STOCK_AND_PRODUCTS,
    successMessage: (_, { action }) => DECISION_MESSAGES[action],
  });

/**
 * Several requests at once ("Mirato të zgjedhurat", "U morën"), one after
 * the other so each keeps the server's checks; one message at the end.
 * If some fail, the others still go and the error says how many didn't.
 */
export const useDecideStockRequests = () =>
  useApiMutation({
    mutationFn: async ({
      ids,
      action,
    }: {
      ids: number[];
      action: 'approve' | 'issue';
    }) => {
      const failed: string[] = [];
      for (const id of ids) {
        try {
          await decideStockRequest(id, action);
        } catch (error) {
          failed.push(getApiErrorMessage(error));
        }
      }
      if (failed.length > 0) {
        throw new Error(
          `${ids.length - failed.length} nga ${ids.length} u ruajtën. ${failed.length} nuk u ruajtën: ${failed[0]}`,
        );
      }
      return ids.length;
    },
    invalidate: STOCK_AND_PRODUCTS,
    // A partial failure still saved some rows: refresh either way.
    invalidateOnError: true,
    successMessage: (n, { action }) =>
      action === 'approve'
        ? `${n} kërkesa u miratuan`
        : `${n} kërkesa u shënuan si të marra`,
  });

export const useRejectStockRequest = () =>
  useApiMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      rejectStockRequest(id, reason),
    invalidate: STOCK,
    successMessage: 'Kërkesa u refuzua',
  });

export const useSaveShipment = () =>
  useApiMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: ShipmentPayload }) =>
      id === undefined ? createShipment(payload) : updateShipment(id, payload),
    invalidate: STOCK,
    successMessage: (shipment, { id }) =>
      `Dërgesa "${shipment.name}" u ${id === undefined ? 'shtua' : 'ndryshua'}`,
  });

export const useReceiveShipment = () =>
  useApiMutation({
    mutationFn: ({ id, ...payload }: { id: number } & ReceiveShipmentPayload) =>
      receiveShipment(id, payload),
    invalidate: STOCK_AND_PRODUCTS,
    successMessage: (shipment) =>
      shipment.sentToSites.length > 0
        ? `Malli arriti: "${shipment.name}" · ${pluralize(shipment.sentToSites.length, 'pjesë shkon', 'pjesë shkojnë')} drejt e në terren, pjesa tjetër në depo`
        : `Malli arriti: "${shipment.name}" u shtua në depo`,
  });

// Straight to a site: no stock changes, but the project's history does
// (STOCK refreshes the projects too).
export const useDeliverShipment = () =>
  useApiMutation({
    mutationFn: ({ id, receivedAt }: { id: number; receivedAt: string }) =>
      deliverShipment(id, receivedAt),
    invalidate: STOCK,
    successMessage: (shipment) =>
      `Malli arriti në terren: "${shipment.name}"${shipment.project ? ` · ${shipment.project.title}` : ''}`,
  });

export const useCancelShipment = () =>
  useApiMutation({
    mutationFn: cancelShipment,
    invalidate: STOCK,
    successMessage: (shipment) => `"${shipment.name}" u anulua`,
  });

export const useCreateWarehouse = () =>
  useApiMutation({
    mutationFn: createWarehouse,
    invalidate: [['stock', 'warehouses']],
    successMessage: (warehouse) => `Depoja "${warehouse.name}" u shtua`,
  });

/** A dry run: computes what the import would do, changes nothing. */
export const usePreviewImport = () =>
  useApiMutation({
    mutationFn: (rows: ImportRow[]) => importStock({ dryRun: true, rows }),
  });

export const useCommitImport = () =>
  useApiMutation({
    mutationFn: (rows: ImportRow[]) => importStock({ dryRun: false, rows }),
    invalidate: [...STOCK_AND_PRODUCTS, ['suppliers']],
    successMessage: ({ created, updated }) =>
      `Importi përfundoi: ${created} të reja, ${updated} të përditësuara`,
  });

/**
 * Damage reports, all or filtered (by status, product or project); idle
 * while `params` is null.
 */
export const useDamageReports = (
  params?: {
    status?: DamageStatus;
    productId?: number;
    projectId?: number;
  } | null,
) =>
  useQuery({
    queryKey: ['stock', 'damage', params ?? 'all'],
    queryFn: params === null ? skipToken : () => getDamageReports(params),
  });

/** "Raporto mall të dëmtuar", with the photos' upload progress. */
export function useCreateDamageReport() {
  const { progress, setProgress, reset } = useUploadProgress();
  const mutation = useApiMutation({
    mutationFn: (payload: DamageReportPayload) =>
      createDamageReport(payload, setProgress),
    onSettled: reset,
    invalidate: DAMAGE,
    successMessage: 'Raporti u dërgua. Menaxheri i stokut u njoftua.',
  });
  return { ...mutation, progress };
}

export const useDecideDamageReport = () =>
  useApiMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: DamageDecisionPayload;
    }) => decideDamageReport(id, payload),
    invalidate: DAMAGE,
    successMessage: (report) =>
      `U vendos: ${DAMAGE_STATUS_LOOKS[report.status].label.toLowerCase()} (${formatQuantity(report.quantity, report.product.unit)} ${report.product.name})`,
  });

export const useDeleteDamageReport = () =>
  useApiMutation({
    mutationFn: deleteDamageReport,
    invalidate: DAMAGE,
    successMessage: 'Raporti u fshi',
  });
