import {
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

// POST /stock/requests: "I need this much of this product (for this deal)".
export class CreateStockRequestDto {
  @IsInt()
  productId: number;

  @IsInt()
  @Min(1, { message: 'Sasia duhet të jetë më e madhe se 0' })
  @Max(10_000_000)
  quantity: number;

  @IsOptional()
  @IsInt()
  projectId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

// POST /stock/requests/:id/reject
export class RejectStockRequestDto {
  @IsString()
  @IsNotEmpty({ message: 'Shkruani arsyen e refuzimit' })
  @MaxLength(500)
  reason: string;
}

// POST /stock/requests/:id/issue: the material left the warehouse.
export class IssueStockRequestDto {
  // Default: today.
  @IsOptionalNotNull()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  occurredAt?: string;
}
