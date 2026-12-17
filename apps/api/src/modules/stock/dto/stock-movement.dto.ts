import {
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
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';
import { DAY, DAY_MESSAGE } from '../stock.utils';

const MAX_QTY = 10_000_000;

// POST /stock/movements/in: goods arrived outside a shipment.
export class CreateInMovementDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1, { message: 'Sasia duhet të jetë më e madhe se 0' })
  @Max(MAX_QTY)
  quantity: number;

  // Default: today.
  @IsOptionalNotNull()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  occurredAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;

  // "Stoku doganor" instead of the normal stock. Default: normal.
  @IsOptional()
  @IsBoolean()
  customs?: boolean;

  // The supplier the goods came from (optional).
  @IsOptional()
  @IsInt()
  supplierId?: number | null;
}

// POST /stock/movements/adjust: after a physical count.
export class CreateAdjustmentDto {
  @IsInt()
  productId: number;

  // What is really on the shelf.
  @IsInt()
  @Min(0, { message: 'Sasia e numëruar nuk mund të jetë negative' })
  @Max(MAX_QTY)
  countedQuantity: number;

  // Why the count differs, e.g. "Inventari vjetor".
  @IsString()
  @IsNotEmpty({ message: 'Shkruani arsyen e korrigjimit' })
  @MaxLength(500)
  note: string;
}
