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

  // Set: the goods go straight to this project's site and never enter the
  // depot (never stock). Null or left out: they go to the depot.
  @IsOptional()
  @IsInt()
  projectId?: number | null;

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

// The part of an arriving shipment sent on to one project's site.
export class SiteSplitDto {
  @IsInt()
  projectId: number;

  @IsArray()
  @ArrayMinSize(1, { message: 'Shkruani sa shkon në këtë projekt' })
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ShipmentLineDto)
  lines: ShipmentLineDto[];
}

// POST /stock/shipments/:id/deliver (on the project's site)
export class DeliverShipmentDto {
  // Default: today.
  @IsOptionalNotNull()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  receivedAt?: string;
}

// POST /stock/shipments/:id/receive (into the depot)
export class ReceiveShipmentDto extends DeliverShipmentDto {
  // Parts sent on straight to project sites; the rest enters the depot.
  // Each becomes its own shipment on its way to that site.
  @IsOptionalNotNull()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SiteSplitDto)
  toSites?: SiteSplitDto[];
}
