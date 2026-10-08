import {
  IconBattery3,
  IconBolt,
  IconCircleDot,
  IconFrame,
  IconPlug,
  IconSolarPanel,
  type Icon,
} from '@tabler/icons-react';
import { ProductCategory, type ListFilter } from '@/interfaces';
import type { Tone } from './tones';

export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  [ProductCategory.PANEL]: 'Panel',
  [ProductCategory.INVERTER]: 'Invertor',
  [ProductCategory.BATTERY]: 'Bateri',
  [ProductCategory.MOUNTING]: 'Montim',
  [ProductCategory.CABLE]: 'Kabllo',
  [ProductCategory.OTHER]: 'Tjetër',
};

/** The tint of a category's icon tile; categories carry no status meaning. */
export const PRODUCT_CATEGORY_TONES: Record<ProductCategory, Tone> = {
  [ProductCategory.PANEL]: 'primary',
  [ProductCategory.INVERTER]: 'accent',
  [ProductCategory.BATTERY]: 'success',
  [ProductCategory.MOUNTING]: 'neutral',
  [ProductCategory.CABLE]: 'info',
  [ProductCategory.OTHER]: 'neutral',
};

export const PRODUCT_CATEGORY_OPTIONS = Object.values(ProductCategory).map(
  (value) => ({ value, label: PRODUCT_CATEGORY_LABELS[value] }),
);

/** The pills above the products table: all, then each category. */
export const PRODUCT_FILTERS: {
  value: ListFilter<ProductCategory>;
  label: string;
}[] = [{ value: 'ALL', label: 'Të gjitha' }, ...PRODUCT_CATEGORY_OPTIONS];

export const PRODUCT_CATEGORY_ICONS: Record<ProductCategory, Icon> = {
  [ProductCategory.PANEL]: IconSolarPanel,
  [ProductCategory.INVERTER]: IconBolt,
  [ProductCategory.BATTERY]: IconBattery3,
  [ProductCategory.MOUNTING]: IconFrame,
  [ProductCategory.CABLE]: IconCircleDot,
  [ProductCategory.OTHER]: IconPlug,
};
