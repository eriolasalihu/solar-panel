import { apiClient } from '@/api/client';
import type {
  CreateProductPayload,
  IProduct,
  ProductPayload,
} from '@/interfaces';

// Listing, stock and profile fields live under /stock (stockService); these
// keep the catalogue fields: name, SKU, category, prices, supplier.

export async function createProduct(
  payload: CreateProductPayload,
): Promise<IProduct> {
  const { data } = await apiClient.post<IProduct>('/products', payload);
  return data;
}

export async function updateProduct(
  id: number,
  payload: ProductPayload,
): Promise<IProduct> {
  const { data } = await apiClient.patch<IProduct>(`/products/${id}`, payload);
  return data;
}

/** No longer sold or stocked: out of the lists, history kept. */
export async function archiveProduct(id: number): Promise<IProduct> {
  const { data } = await apiClient.post<IProduct>(`/products/${id}/archive`);
  return data;
}

export async function restoreProduct(id: number): Promise<IProduct> {
  const { data } = await apiClient.post<IProduct>(`/products/${id}/restore`);
  return data;
}

/** Only a product with no history; the API explains when it can't. */
export async function deleteProduct(id: number): Promise<void> {
  await apiClient.delete(`/products/${id}`);
}
