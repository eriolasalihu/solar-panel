import { useStockProducts } from '@/api/queries';

/** The stock product a form has picked (its id as a string), if loaded. */
export function useSelectedStockProduct(productId: string) {
  const { data: products } = useStockProducts();
  return productId
    ? products?.find((p) => String(p.id) === productId)
    : undefined;
}
