export enum ProductCategory {
  PANEL = 'PANEL',
  INVERTER = 'INVERTER',
  BATTERY = 'BATTERY',
  MOUNTING = 'MOUNTING',
  CABLE = 'CABLE',
  OTHER = 'OTHER',
}

export interface IProduct {
  id: number;
  name: string;
  sku: string;
  category: ProductCategory;
  powerWatts: number | null;
  unitCost: number;
  salePrice: number;
  /** Profit share of the sale price in %, e.g. 26; null when price is 0. */
  marginPercent: number | null;
  stockQuantity: number;
  supplierId: number;
  supplier: { id: number; name: string; country: string };
  usedInProjects: number;
  /** Signed link relative to the API (apiFileUrl()); null without a photo. */
  imageUrl: string | null;
  imageCredit: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ProductPayload = Pick<
  IProduct,
  | 'name'
  | 'sku'
  | 'category'
  | 'powerWatts'
  | 'unitCost'
  | 'salePrice'
  | 'supplierId'
>;

/**
 * Only a new product takes a quantity (written as an IN movement); after
 * that stock changes through /stock.
 */
export type CreateProductPayload = ProductPayload &
  Pick<IProduct, 'stockQuantity'>;
