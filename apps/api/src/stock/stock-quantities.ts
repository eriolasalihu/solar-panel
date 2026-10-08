import {
  DamageLocation,
  DamageStatus,
  Prisma,
  StockRequestStatus,
} from '@prisma/client';
import { StockHeld } from './stock.utils';

type Db = Prisma.TransactionClient;

/**
 * Damage found while the goods were in the warehouse's custody. While such
 * a report is REPORTED its units are "të dëmtuara" and not free; TRANSPORT
 * and SITE concern material that already left (no stock change).
 */
export const STOCK_DAMAGE_LOCATIONS: DamageLocation[] = [
  DamageLocation.ARRIVAL,
  DamageLocation.WAREHOUSE,
];

export const affectsStock = (location: DamageLocation) =>
  STOCK_DAMAGE_LOCATIONS.includes(location);

/** The damage reports that hold units back from the free stock. */
export const heldDamageWhere = {
  status: DamageStatus.REPORTED,
  location: { in: STOCK_DAMAGE_LOCATIONS },
} satisfies Prisma.DamageReportWhereInput;

const NOTHING: StockHeld = { reserved: 0, damaged: 0 };

/**
 * Reserved (approved requests) and damaged (pending in-warehouse damage
 * reports) per product, as a lookup, in two queries whatever the count. Every place that
 * works out free stock reads it here, then calls freeQuantity()/stockStatus().
 * Works with the prisma client or a transaction's `tx`.
 */
export async function heldQuantities(db: Db, productIds: number[]) {
  const ids = [...new Set(productIds)];
  const held = new Map<number, StockHeld>();
  if (ids.length === 0) return (): StockHeld => NOTHING;
  const [reserved, damaged] = await Promise.all([
    db.stockRequest.groupBy({
      by: ['productId'],
      where: { productId: { in: ids }, status: StockRequestStatus.APPROVED },
      _sum: { quantity: true },
    }),
    db.damageReport.groupBy({
      by: ['productId'],
      where: { productId: { in: ids }, ...heldDamageWhere },
      _sum: { quantity: true },
    }),
  ]);
  const entry = (id: number) => {
    let e = held.get(id);
    if (!e) {
      e = { reserved: 0, damaged: 0 };
      held.set(id, e);
    }
    return e;
  };
  for (const r of reserved) entry(r.productId).reserved = r._sum.quantity ?? 0;
  for (const d of damaged) entry(d.productId).damaged = d._sum.quantity ?? 0;
  return (productId: number): StockHeld => held.get(productId) ?? NOTHING;
}
