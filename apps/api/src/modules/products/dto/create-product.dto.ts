import { ProductCategory } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

const money = {
  maxDecimalPlaces: 2,
} as const;

// The body for POST /products: one item in ACSOLAR's catalogue.
// Prices are in EUR with at most 2 decimals (DB is Decimal(12,2)).
export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  // Stock-keeping unit: a short unique code, e.g. "PNL-JA-550".
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9._-]{1,49}$/, {
    message:
      'sku duhet të ketë 2–50 shkronja, numra, pika, viza ose nënvija (p.sh. PNL-JA-550)',
  })
  sku: string;

  @IsEnum(ProductCategory)
  category: ProductCategory;

  // Rated power for panels/inverters, e.g. 550 for a 550 W panel.
  @IsOptional()
  @IsInt()
  @Min(0)
  powerWatts?: number | null;

  // What ACSOLAR pays the supplier.
  @IsNumber(money, {
    message: 'unitCost duhet të jetë çmim me më së shumti 2 decimale',
  })
  @Min(0)
  @Max(9_999_999_999)
  unitCost: number;

  // What ACSOLAR charges customers.
  @IsNumber(money, {
    message: 'salePrice duhet të jetë çmim me më së shumti 2 decimale',
  })
  @Min(0)
  @Max(9_999_999_999)
  salePrice: number;

  // Initial stock; written as an IN movement "Sasia fillestare".
  @IsOptionalNotNull()
  @IsInt()
  @Min(0)
  stockQuantity?: number;

  @IsInt()
  supplierId: number;
}
