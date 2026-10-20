import {
  archiveProduct,
  createProduct,
  deleteProduct,
  restoreProduct,
  updateProduct,
  updateStockProfile,
} from '@/api/services';
import type {
  CreateProductPayload,
  ProductPayload,
  StockProfilePayload,
} from '@/interfaces';
import { useApiMutation } from './useApiMutation';

// A product's catalogue fields go to /products and its unit and minimum to
// /stock/products/:id/profile, so saving the form is two requests.
const AFFECTED = [['products'], ['stock']] as const;

type ProfileFields = Pick<StockProfilePayload, 'unit' | 'minQuantity'>;

export const useCreateProduct = () =>
  useApiMutation({
    mutationFn: async ({
      product,
      profile,
    }: {
      product: CreateProductPayload;
      profile: ProfileFields;
    }) => {
      const created = await createProduct(product);
      await updateStockProfile(created.id, profile);
      return created;
    },
    invalidate: AFFECTED,
    successMessage: (product) => `Produkti "${product.name}" u shtua`,
  });

export const useUpdateProduct = () =>
  useApiMutation({
    mutationFn: async ({
      id,
      product,
      profile,
    }: {
      id: number;
      product: ProductPayload;
      profile: ProfileFields;
    }) => {
      const [updated] = await Promise.all([
        updateProduct(id, product),
        updateStockProfile(id, profile),
      ]);
      return updated;
    },
    invalidate: AFFECTED,
    successMessage: (product) => `Produkti "${product.name}" u ndryshua`,
  });

export const useArchiveProduct = () =>
  useApiMutation({
    mutationFn: ({ id, archived }: { id: number; archived: boolean }) =>
      archived ? archiveProduct(id) : restoreProduct(id),
    invalidate: AFFECTED,
    successMessage: (p, { archived }) =>
      archived ? `${p.name} u arkivua` : `${p.name} u rikthye`,
  });

export const useDeleteProduct = () =>
  useApiMutation({
    mutationFn: deleteProduct,
    invalidate: AFFECTED,
    successMessage: 'Produkti u fshi',
  });
