import { z } from 'zod';
import { ProductCategory, StockUnit } from '@/interfaces';
import { count, optionalCount } from './fields';

const price = (requiredMessage: string) =>
  z
    .string()
    .trim()
    .min(1, requiredMessage)
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), {
      message: 'Një çmim si 95 ose 95.50',
    });

// Same rules as nestjs-api's CreateProductDto, plus the stock profile's unit
// and minimum. `stockQuantity` is only sent for a new product.
export const productSchema = z.object({
  name: z.string().trim().min(1, 'Emri është i detyrueshëm'),
  sku: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9._-]{1,49}$/,
      '2–50 shkronja, numra, pika ose viza, p.sh. PNL-JA-550',
    ),
  category: z.nativeEnum(ProductCategory),
  powerWatts: optionalCount,
  unitCost: price('Kostoja është e detyrueshme'),
  salePrice: price('Çmimi i shitjes është i detyrueshëm'),
  unit: z.nativeEnum(StockUnit),
  minQuantity: count(0, 'Shkruani minimumin (0 nëse s’ka)'),
  stockQuantity: optionalCount,
  supplierId: z.string().min(1, 'Zgjidhni furnitorin'),
});

export type ProductFormValues = z.infer<typeof productSchema>;
