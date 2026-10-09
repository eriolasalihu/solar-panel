import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsOptionalNotNull } from '../../common/validators';
import { DAY, DAY_MESSAGE } from '../stock.utils';

export class ShipmentLineDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1, { message: 'Sasia duhet të jetë më e madhe se 0' })
  @Max(10_000_000)
  quantity: number;
}

// POST /stock/shipments: goods on the way, e.g. a container from China.
export class CreateShipmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  origin?: string | null;

  @IsOptional()
  @IsInt()
  supplierId?: number | null;

  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  expectedAt: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @IsArray()
  @ArrayMinSize(1, { message: 'Dërgesa duhet të ketë të paktën një produkt' })
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ShipmentLineDto)
  lines: ShipmentLineDto[];
}

// PATCH /stock/shipments/:id: same fields, all optional; `lines` replaces all.
export class UpdateShipmentDto extends PartialType(CreateShipmentDto, {
  skipNullProperties: false,
}) {}

// POST /stock/shipments/:id/cancel — needs confirm: true.
export class CancelShipmentDto {
  @IsOptional()
  @IsBoolean()
  confirm?: boolean;
}

// POST /stock/shipments/:id/receive
export class ReceiveShipmentDto {
  // Default: today.
  @IsOptionalNotNull()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  receivedAt?: string;
}
