import { apiClient } from '@/api/client';
import type {
  ISupplierReceipts,
  IProductReservations,
  ICustomsStockRow,
  IProductDocument,
  ProductSuppliersPayload,
  DamageDecisionPayload,
  DamageReportPayload,
  DamageStatus,
  IActivityItem,
  IDamageReport,
  IImportResult,
  ImportRow,
  IShipment,
  IStockMovement,
  IStockOverview,
  IStockProduct,
  IStockProductDetail,
  IStockRequest,
  IWarehouse,
  MovementFilters,
  ReceiveShipmentPayload,
  ShipmentPayload,
  StockAdjustPayload,
  StockInPayload,
  StockProfilePayload,
  StockRequestPayload,
  UploadProgress,
  WarehousePayload,
} from '@/interfaces';
import { toPercent } from './transfer';

export async function getStockOverview(): Promise<IStockOverview> {
  const { data } = await apiClient.get<IStockOverview>('/stock/overview');
  return data;
}

/** The active products. */
export async function getStockProducts(): Promise<IStockProduct[]> {
  const { data } = await apiClient.get<IStockProduct[]>('/stock/products');
  return data;
}

export async function getStockProduct(
  id: number,
): Promise<IStockProductDetail> {
  const { data } = await apiClient.get<IStockProductDetail>(
    `/stock/products/${id}`,
  );
  return data;
}

/** «Furnitorët»: the pieces that came from each supplier. */
export async function getSupplierReceipts(
  productId: number,
): Promise<ISupplierReceipts[]> {
  const { data } = await apiClient.get<ISupplierReceipts[]>(
    `/stock/products/${productId}/supplier-receipts`,
  );
  return data;
}

/** «Të zëna për projekte»: each request that holds the product. */
export async function getProductReservations(
  productId: number,
): Promise<IProductReservations> {
  const { data } = await apiClient.get<IProductReservations>(
    `/stock/products/${productId}/reservations`,
  );
  return data;
}

export async function updateStockProfile(
  id: number,
  payload: StockProfilePayload,
): Promise<IStockProduct> {
  const { data } = await apiClient.patch<IStockProduct>(
    `/stock/products/${id}/profile`,
    payload,
  );
  return data;
}

/** A product's suppliers: the whole list and which one is main. */
export async function setProductSuppliers(
  id: number,
  payload: ProductSuppliersPayload,
): Promise<IStockProduct> {
  const { data } = await apiClient.put<IStockProduct>(
    `/stock/products/${id}/suppliers`,
    payload,
  );
  return data;
}

/** A product's documents, newest first. */
export async function getProductDocuments(
  productId: number,
): Promise<IProductDocument[]> {
  const { data } = await apiClient.get<IProductDocument[]>(
    `/stock/products/${productId}/documents`,
  );
  return data;
}

/** Multipart: one document on the product (`movementId`: its stock entry). */
export async function uploadProductDocument(
  productId: number,
  file: File,
  movementId?: number,
  onProgress?: UploadProgress,
): Promise<IProductDocument> {
  const body = new FormData();
  if (movementId !== undefined) body.append('movementId', String(movementId));
  body.append('file', file, file.name);
  const { data } = await apiClient.post<IProductDocument>(
    `/stock/products/${productId}/documents`,
    body,
    { onUploadProgress: toPercent(onProgress) },
  );
  return data;
}

export async function deleteProductDocument(docId: number): Promise<void> {
  await apiClient.delete(`/stock/documents/${docId}`);
}

/** Multipart: the product's photo (already resized), replacing any old one. */
export async function uploadStockProductImage(
  id: number,
  image: File,
  onProgress?: UploadProgress,
): Promise<IStockProduct> {
  const body = new FormData();
  body.append('image', image, image.name);
  const { data } = await apiClient.post<IStockProduct>(
    `/stock/products/${id}/image`,
    body,
    { onUploadProgress: toPercent(onProgress) },
  );
  return data;
}

export async function deleteStockProductImage(
  id: number,
): Promise<IStockProduct> {
  const { data } = await apiClient.delete<IStockProduct>(
    `/stock/products/${id}/image`,
  );
  return data;
}

export async function getStockActivity(params: {
  productId?: number;
  limit?: number;
}): Promise<IActivityItem[]> {
  const { data } = await apiClient.get<IActivityItem[]>('/stock/activity', {
    params,
  });
  return data;
}

export async function getStockMovements(
  params: MovementFilters,
): Promise<IStockMovement[]> {
  const { data } = await apiClient.get<IStockMovement[]>('/stock/movements', {
    params,
  });
  return data;
}

/** "Stoku doganor": per product, how much was added as customs stock. */
export async function getCustomsStock(): Promise<ICustomsStockRow[]> {
  const { data } = await apiClient.get<ICustomsStockRow[]>('/stock/customs');
  return data;
}

export async function recordStockIn(
  payload: StockInPayload,
): Promise<IStockMovement> {
  const { data } = await apiClient.post<IStockMovement>(
    '/stock/movements/in',
    payload,
  );
  return data;
}

export async function adjustStock(
  payload: StockAdjustPayload,
): Promise<IStockMovement> {
  const { data } = await apiClient.post<IStockMovement>(
    '/stock/movements/adjust',
    payload,
  );
  return data;
}

/**
 * All of them (the page filters by status itself to show counts), or one
 * project's.
 */
export async function getStockRequests(params?: {
  projectId?: number;
}): Promise<IStockRequest[]> {
  const { data } = await apiClient.get<IStockRequest[]>('/stock/requests', {
    params,
  });
  return data;
}

export async function createStockRequest(
  payload: StockRequestPayload,
): Promise<IStockRequest> {
  const { data } = await apiClient.post<IStockRequest>(
    '/stock/requests',
    payload,
  );
  return data;
}

/** approve | issue | cancel: the state changes that take no body. */
export async function decideStockRequest(
  id: number,
  action: 'approve' | 'issue' | 'cancel',
): Promise<IStockRequest> {
  const { data } = await apiClient.post<IStockRequest>(
    `/stock/requests/${id}/${action}`,
  );
  return data;
}

export async function rejectStockRequest(
  id: number,
  reason: string,
): Promise<IStockRequest> {
  const { data } = await apiClient.post<IStockRequest>(
    `/stock/requests/${id}/reject`,
    { reason },
  );
  return data;
}

export async function getShipments(): Promise<IShipment[]> {
  const { data } = await apiClient.get<IShipment[]>('/stock/shipments');
  return data;
}

export async function createShipment(
  payload: ShipmentPayload,
): Promise<IShipment> {
  const { data } = await apiClient.post<IShipment>('/stock/shipments', payload);
  return data;
}

export async function updateShipment(
  id: number,
  payload: ShipmentPayload,
): Promise<IShipment> {
  const { data } = await apiClient.patch<IShipment>(
    `/stock/shipments/${id}`,
    payload,
  );
  return data;
}

export async function receiveShipment(
  id: number,
  payload: ReceiveShipmentPayload,
): Promise<IShipment> {
  const { data } = await apiClient.post<IShipment>(
    `/stock/shipments/${id}/receive`,
    payload,
  );
  return data;
}

/** Straight to a site: its manager confirms it arrived. Nothing enters stock. */
export async function deliverShipment(
  id: number,
  receivedAt: string,
): Promise<IShipment> {
  const { data } = await apiClient.post<IShipment>(
    `/stock/shipments/${id}/deliver`,
    { receivedAt },
  );
  return data;
}

/** A project's shipments straight to its site, for its profile. */
export async function getProjectShipments(
  projectId: number,
): Promise<IShipment[]> {
  const { data } = await apiClient.get<IShipment[]>('/stock/shipments', {
    params: { projectId },
  });
  return data;
}

/** Irreversible: called only from the ConfirmModal, hence `confirm: true`. */
export async function cancelShipment(id: number): Promise<IShipment> {
  const { data } = await apiClient.post<IShipment>(
    `/stock/shipments/${id}/cancel`,
    { confirm: true },
  );
  return data;
}

export async function getWarehouses(): Promise<IWarehouse[]> {
  const { data } = await apiClient.get<IWarehouse[]>('/stock/warehouses');
  return data;
}

export async function createWarehouse(
  payload: WarehousePayload,
): Promise<IWarehouse> {
  const { data } = await apiClient.post<IWarehouse>(
    '/stock/warehouses',
    payload,
  );
  return data;
}

export async function importStock(payload: {
  dryRun: boolean;
  rows: ImportRow[];
}): Promise<IImportResult> {
  const { data } = await apiClient.post<IImportResult>(
    '/stock/import',
    payload,
  );
  return data;
}

// ---------- Damaged goods ----------

/** Waiting ones first (oldest first), then the decided ones, newest first. */
export async function getDamageReports(params?: {
  status?: DamageStatus;
  productId?: number;
  projectId?: number;
}): Promise<IDamageReport[]> {
  const { data } = await apiClient.get<IDamageReport[]>('/stock/damage', {
    params,
  });
  return data;
}

/** Multipart: the report and up to six photos (already resized). */
export async function createDamageReport(
  { photos, projectId, shipmentId, ...fields }: DamageReportPayload,
  onProgress?: UploadProgress,
): Promise<IDamageReport> {
  const body = new FormData();
  body.append('productId', String(fields.productId));
  body.append('quantity', String(fields.quantity));
  body.append('location', fields.location);
  body.append('description', fields.description);
  if (projectId !== null) body.append('projectId', String(projectId));
  if (shipmentId !== null) body.append('shipmentId', String(shipmentId));
  photos.forEach((photo) => body.append('photos', photo, photo.name));
  const { data } = await apiClient.post<IDamageReport>('/stock/damage', body, {
    onUploadProgress: toPercent(onProgress),
  });
  return data;
}

export async function decideDamageReport(
  id: number,
  payload: DamageDecisionPayload,
): Promise<IDamageReport> {
  const { data } = await apiClient.post<IDamageReport>(
    `/stock/damage/${id}/decide`,
    payload,
  );
  return data;
}

export async function deleteDamageReport(id: number): Promise<IDamageReport> {
  const { data } = await apiClient.delete<IDamageReport>(`/stock/damage/${id}`);
  return data;
}
