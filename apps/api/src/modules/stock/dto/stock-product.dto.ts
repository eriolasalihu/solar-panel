import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { StockUnit } from '@prisma/client';
import { IsOptionalNotNull } from '../../../common/validators';

// One row of the "Specifikimet" table, e.g. { label: "Fuqia", value: "550 W" }.
export class SpecDto {
  @IsString()
  @MaxLength(200, {
    message: 'Emri i specifikimit duhet të ketë të shumtën 200 karaktere',
  })
  label: string;

  @IsString()
  @MaxLength(200, {
    message: 'Vlera e specifikimit duhet të ketë të shumtën 200 karaktere',
  })
  value: string;
}

// PATCH /stock/products/:id/profile: how and where a product is kept.
// Stock quantities are not here: they change through movements only.
export class UpdateStockProfileDto {
  @IsOptionalNotNull()
  @IsEnum(StockUnit)
  unit?: StockUnit;

  @IsOptionalNotNull()
  @IsInt()
  @Min(0, { message: 'Minimumi nuk mund të jetë negativ' })
  minQuantity?: number;

  // null = not in any warehouse.
  @IsOptional()
  @IsInt()
  warehouseId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  packaging?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  storageNote?: string | null;

  // For the engineer's calculator ("Për kalkulim"); null clears.
  // Panels: open-circuit voltage (V) and area (m²). Inverters: max DC input (V).
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Voc duhet të jetë numër me deri në 2 decimale' },
  )
  @Min(0.01, { message: 'Voc duhet të jetë më i madh se 0' })
  @Max(9999.99, { message: 'Voc duhet të jetë më i vogël se 10 000 V' })
  vocVolts?: number | null;

  @IsOptional()
  @IsInt({ message: 'Tensioni maksimal DC duhet të jetë numër i plotë' })
  @Min(1, { message: 'Tensioni maksimal DC duhet të jetë më i madh se 0' })
  @Max(100_000)
  maxDcVolts?: number | null;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Sipërfaqja duhet të jetë numër me deri në 2 decimale' },
  )
  @Min(0.01, { message: 'Sipërfaqja duhet të jetë më e madhe se 0' })
  @Max(999.99)
  areaM2?: number | null;

  // Replaces the whole list, in this order.
  @IsOptionalNotNull()
  @IsArray()
  @ArrayMaxSize(30, { message: 'Të shumtën 30 specifikime' })
  @ValidateNested({ each: true })
  @Type(() => SpecDto)
  specs?: SpecDto[];
}

// PUT /stock/products/:id/suppliers: the whole list, and which is the main.
export class SetProductSuppliersDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Produkti duhet të ketë të paktën një furnitor' })
  @ArrayMaxSize(20)
  @IsInt({ each: true })
  supplierIds: number[];

  @IsInt()
  mainSupplierId: number;
}
