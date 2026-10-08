import { STOCK_TERMS, STOCK_UNIT_LABELS } from '@/config/stock';
import type { StockUnit } from '@/interfaces';

// German grouping gives "3.200" for four digits too, like the client's
// sheets (Albanian only groups from five digits up).
const plain = new Intl.NumberFormat('de-DE');
const signed = new Intl.NumberFormat('de-DE', { signDisplay: 'exceptZero' });

/** 3200 -> "3.200 m", 1 -> "1 copë"; `signed` adds + / − ("+360 copë"). */
export const formatQuantity = (
  quantity: number,
  unit: StockUnit,
  options: { signed?: boolean } = {},
) =>
  `${(options.signed ? signed : plain).format(quantity)} ${STOCK_UNIT_LABELS[unit]}`;

/** A product's minimum: "100 copë", or "nuk është caktuar" when 0. */
export const formatMinimum = (minQuantity: number, unit: StockUnit) =>
  minQuantity > 0 ? formatQuantity(minQuantity, unit) : STOCK_TERMS.minNotSet;
