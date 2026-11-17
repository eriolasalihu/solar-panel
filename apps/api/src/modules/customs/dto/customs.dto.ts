import { CustomsDestination } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';
import { DAY, DAY_MESSAGE } from '../../stock/stock.utils';

const QUANTITY_MESSAGE = 'Sasia duhet të jetë më e madhe se 0';
const MAX_QUANTITY = 10_000_000;
const MAX_AMOUNT = 100_000_000;

// POST /stock/customs/shipments: "Shto dërgesë doganore".
export class CreateCustomsShipmentDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1, { message: QUANTITY_MESSAGE })
  @Max(MAX_QUANTITY)
  quantity: number;

  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  arrivedOn: string;

  @IsOptional()
  @IsInt()
  supplierId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  containerNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  /** Made once by the form: a repeated call returns the first shipment. */
  @IsUUID()
  clientKey: string;
}

// PATCH /stock/customs/shipments/:id
export class UpdateCustomsShipmentDto {
  /** Changing it once the shipment has a release: admin, with a reason. */
  @IsOptionalNotNull()
  @IsInt()
  @Min(1, { message: QUANTITY_MESSAGE })
  @Max(MAX_QUANTITY)
  quantity?: number;

  @IsOptionalNotNull()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  arrivedOn?: string;

  @IsOptional()
  @IsInt()
  supplierId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  containerNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string | null;
}

// PUT /stock/customs/shipments/:id/storage-cost (Financa, admin).
export class SetStorageCostDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_AMOUNT)
  storageCostPerDay: number | null;
}

// POST /stock/customs/reservations: "Rezervo për projekt".
export class CreateCustomsReservationDto {
  @IsInt()
  productId: number;

  @IsInt()
  projectId: number;

  @IsInt()
  @Min(1, { message: QUANTITY_MESSAGE })
  @Max(MAX_QUANTITY)
  quantity: number;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  neededOn?: string | null;

  @IsUUID()
  clientKey: string;
}

// PATCH /stock/customs/reservations/:id
export class UpdateCustomsReservationDto {
  @IsOptionalNotNull()
  @IsInt()
  @Min(1, { message: QUANTITY_MESSAGE })
  @Max(MAX_QUANTITY)
  quantity?: number;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  neededOn?: string | null;
}

// PUT /stock/customs/products/:productId/settings (Financa, admin). A
// null clears the value: the estimate then shows "—".
export class SetCustomsSettingsDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_AMOUNT)
  customsValue: number | null;

  /** 0.10 = 10 % */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(1)
  dutyRate: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(1)
  vatRate: number | null;
}

// POST /stock/customs/releases: step 1, "Zhdogano dhe dërgo".
export class CreateCustomsReleaseDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1, { message: QUANTITY_MESSAGE })
  @Max(MAX_QUANTITY)
  quantity: number;

  @IsEnum(CustomsDestination)
  destination: CustomsDestination;

  /** For a site: the project, who receives, and the day it is needed. */
  @IsOptional()
  @IsInt()
  projectId?: number | null;

  @IsOptional()
  @IsInt()
  receiverId?: number | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  neededOn?: string | null;

  /** "Dërgo nga dogana": the reservation this request is made from. */
  @IsOptional()
  @IsInt()
  reservationId?: number | null;

  @IsUUID()
  clientKey: string;
}

// POST /stock/customs/releases/:id/cancel
export class CancelCustomsReleaseDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string | null;
}

// PUT /stock/customs/draft: "Ruaj si draft" (the form's fields, as they are).
export class SaveCustomsDraftDto {
  @IsObject()
  @IsNotEmpty()
  data: Record<string, unknown>;
}
