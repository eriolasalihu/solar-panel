/**
 * «Furnitorët» on a product: how many pieces came from each supplier, and
 * each arrival. An arrival is goods coming from outside the company:
 * - into the depot: «Shto mall në stok» (its own supplier), a received
 *   shipment (the shipment's supplier), a transport picked up at a supplier;
 * - straight to a site: a received shipment that went to a project;
 * - into the customs depot: a customs shipment (DRG-…).
 * Returns from a site and moves between depots are not arrivals. What has
 * no supplier written (older entries, the opening stock) is kept apart as
 * «pa furnitor», so the totals still add up.
 */

export type ReceiptPlace = 'depo' | 'objekt' | 'dogane';

export interface ReceiptSupplier {
  id: number;
  name: string;
}

export interface ReceiptInput {
  date: string; // yyyy-MM-dd
  quantity: number;
  place: ReceiptPlace;
  /** Where it came through: the shipment, the trip, «Shto mall në stok». */
  source: string;
  supplier: ReceiptSupplier | null;
}

export interface ReceiptEntry {
  date: string;
  quantity: number;
  place: ReceiptPlace;
  source: string;
}

export interface SupplierReceipts {
  supplier: ReceiptSupplier | null; // null: «pa furnitor»
  total: number;
  entries: ReceiptEntry[];
}

/**
 * One group per supplier, the most pieces first; «pa furnitor» last.
 * Entries newest first. Zero or negative quantities are left out.
 */
export const groupReceipts = (rows: ReceiptInput[]): SupplierReceipts[] => {
  const groups = new Map<number | null, SupplierReceipts>();
  for (const row of rows) {
    if (row.quantity <= 0) continue;
    const key = row.supplier?.id ?? null;
    let group = groups.get(key);
    if (!group) {
      group = { supplier: row.supplier, total: 0, entries: [] };
      groups.set(key, group);
    }
    group.total += row.quantity;
    group.entries.push({
      date: row.date,
      quantity: row.quantity,
      place: row.place,
      source: row.source,
    });
  }
  for (const group of groups.values()) {
    group.entries.sort((a, b) =>
      a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
    );
  }
  const known = [...groups.values()]
    .filter((g) => g.supplier)
    .sort(
      (a, b) =>
        b.total - a.total || a.supplier!.name.localeCompare(b.supplier!.name),
    );
  const unknown = groups.get(null);
  return unknown ? [...known, unknown] : known;
};
