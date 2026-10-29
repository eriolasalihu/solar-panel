import { PaymentMethod } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';
import { DAY, DAY_MESSAGE } from './invoice.dto';

// POST /finance/invoices/:id/payments: money received on an invoice.
export class CreatePaymentDto {
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Shuma duhet të ketë të shumtën 2 decimale' },
  )
  @Min(0.01, { message: 'Shuma duhet të jetë më e madhe se 0' })
  @Max(9_999_999_999)
  amountEur: number;

  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  paidAt: string;

  // Defaults to BANK_TRANSFER.
  @IsOptionalNotNull()
  @IsEnum(PaymentMethod)
  method?: PaymentMethod;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}
