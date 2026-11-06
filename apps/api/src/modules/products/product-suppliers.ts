import { Prisma } from '@prisma/client';

type Db = Prisma.TransactionClient;

/**
 * Keeps a product's main supplier (Product.supplierId) in its list of
 * suppliers: adds it if it is missing.
 */
export const ensureMainSupplier = (
  db: Db,
  productId: number,
  supplierId: number,
) =>
  db.productSupplier.upsert({
    where: { productId_supplierId: { productId, supplierId } },
    create: { productId, supplierId },
    update: {},
  });
