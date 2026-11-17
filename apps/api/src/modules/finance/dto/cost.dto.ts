import { FinanceCostCategory, FinanceCostKind } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MESSAGE = 'Data duhet të jetë në formatin yyyy-MM-dd';
const AMOUNT_MESSAGE = 'Shuma duhet të jetë më e madhe se 0';

// POST /finance/costs: a bill ACE received, or an expense.
export class CreateCostDto {
  @IsEnum(FinanceCostKind)
  kind: FinanceCostKind;

  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  date: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: AMOUNT_MESSAGE })
  @Max(100_000_000)
  amountEur: number;

  @IsEnum(FinanceCostCategory)
  category: FinanceCostCategory;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  party?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  documentNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  dueDate?: string | null;

  /** Bills: the day it was paid; null = not paid yet. */
  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  paidAt?: string | null;

  @IsOptional()
  @IsInt()
  projectId?: number | null;
}

// PATCH /finance/costs/:id: only what changes; null clears.
export class UpdateCostDto {
  @IsOptionalNotNull()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  date?: string;

  @IsOptionalNotNull()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: AMOUNT_MESSAGE })
  @Max(100_000_000)
  amountEur?: number;

  @IsOptionalNotNull()
  @IsEnum(FinanceCostCategory)
  category?: FinanceCostCategory;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  party?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  documentNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  dueDate?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  paidAt?: string | null;

  @IsOptional()
  @IsInt()
  projectId?: number | null;
}
