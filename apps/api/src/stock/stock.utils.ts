import { BadRequestException } from '@nestjs/common';
import {
  DamageLocation,
  DamageStatus,
  ProductCategory,
  StockUnit,
} from '@prisma/client';
import { format } from 'date-fns';

// ---------- Dates ----------

// DATE columns come back as UTC midnight; read them back as UTC.
export const day = (d: Date) => d.toISOString().slice(0, 10);
// "Today" on Kosovo time (main.ts sets TZ).
export const today = () => format(new Date(), 'yyyy-MM-dd');
export const toDay = (value: string) => new Date(`${value}T00:00:00Z`);

// Calendar dates only ("2026-10-06"): no time part, so no timezone can shift
// them a day (the columns are DATE in the database).
export const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const DAY_MESSAGE = 'Data duhet të jetë në formatin yyyy-MM-dd';

/** A movement can't be dated after today: the ledger records what happened. */
export const pastOrToday = (value: string | undefined, label = 'Data') => {
  const date = value ?? today();
  if (date > today()) {
    throw new BadRequestException(`${label} nuk mund të jetë në të ardhmen`);
  }
  return date;
};

// ---------- Labels (Albanian, as the app shows them) ----------

export const UNIT_LABEL: Record<StockUnit, string> = {
  PIECE: 'copë',
  METER: 'm',
  SET: 'set',
  PAIR: 'palë',
};

export const CATEGORY_LABEL: Record<ProductCategory, string> = {
  PANEL: 'Panel',
  INVERTER: 'Invertor',
  BATTERY: 'Bateri',
  MOUNTING: 'Montim',
  CABLE: 'Kabllo',
  OTHER: 'Tjetër',
};

export const DAMAGE_LOCATION_LABEL: Record<DamageLocation, string> = {
  ARRIVAL: 'Në pranim (nga dërgesa)',
  WAREHOUSE: 'Në depo',
  TRANSPORT: 'Gjatë transportit',
  SITE: 'Në objekt',
};

export const DAMAGE_STATUS_LABEL: Record<DamageStatus, string> = {
  REPORTED: 'Pret vendimin',
  REPAIRED: 'U riparua',
  RETURNED: 'Kthehet te furnitori',
  WRITTEN_OFF: 'Shkruar si humbje',
};

/** 3200 -> "3.200" (same grouping as the money amounts). */
export const num = (n: number) => n.toLocaleString('de-DE');

/** 360, PIECE -> "360 copë". */
export const qty = (n: number, unit: StockUnit) =>
  `${num(n)} ${UNIT_LABEL[unit]}`;

/** "Invertor on-grid 50 kW, trefazor" -> "Invertor on-grid 50 kW" for short titles. */
export const shortName = (name: string) => name.split(',')[0].trim();

// ---------- Status ----------

export const StockStatus = { OK: 'OK', LOW: 'LOW', OUT: 'OUT' } as const;
export type StockStatus = (typeof StockStatus)[keyof typeof StockStatus];

/**
 * What is held back from the physical stock: reserved by approved requests,
 * and damaged units still in the warehouse waiting for a decision
 * (see heldQuantities() in stock-quantities.ts).
 */
export interface StockHeld {
  reserved: number;
  damaged: number;
}

/** The only definition of "free": what can still be promised or reserved. */
export const freeQuantity = (inStock: number, held: StockHeld) =>
  Math.max(0, inStock - held.reserved - held.damaged);

/**
 * OUT when nothing usable is physically there (damaged units don't count);
 * LOW when free stock is under the minimum.
 */
export const stockStatus = (
  inStock: number,
  held: StockHeld,
  minQuantity: number,
): StockStatus => {
  if (inStock - held.damaged <= 0) return StockStatus.OUT;
  if (inStock - held.reserved - held.damaged < minQuantity)
    return StockStatus.LOW;
  return StockStatus.OK;
};

// "pnl-ja-550 " and "PNL-JA-550" are the same SKU (as in ProductsService).
export const normalizeSku = (sku: string) => sku.trim().toUpperCase();
export const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{1,49}$/;
