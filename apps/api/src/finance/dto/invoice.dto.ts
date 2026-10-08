import { PartialType } from '@nestjs/mapped-types';
import {
  IsDateString,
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
import { IsOptionalNotNull } from '../../common/validators';

// Calendar dates only ("2026-10-06"): no time part, so no timezone can shift
// them a day (the columns are DATE in the database).
export const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const DAY_MESSAGE = 'Data duhet të jetë në formatin yyyy-MM-dd';

// POST /finance/invoices. One invoice is usually one instalment of a deal,
// e.g. the 30% advance.
export class CreateInvoiceDto {
  @IsInt()
  projectId: number;

  // Left out = next number of the issue year, e.g. "2026-0007".
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  number?: string;

  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  issuedAt: string;

  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  dueDate: string;

  // EUR, more than 0, max 2 decimals.
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Shuma duhet të ketë të shumtën 2 decimale' },
  )
  @Min(0.01, { message: 'Shuma duhet të jetë më e madhe se 0' })
  @Max(9_999_999_999)
  amountEur: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;
}

// PATCH /finance/invoices/:id: same fields, all optional.
export class UpdateInvoiceDto extends PartialType(CreateInvoiceDto, {
  skipNullProperties: false,
}) {}
