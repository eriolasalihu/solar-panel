import {
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
export const MONTH_MESSAGE = 'Muaji duhet të jetë në formatin yyyy-MM';

// PUT /finance/salaries/employees/:employeeId: null = no salary set.
export class SetSalaryDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000)
  monthlyEur: number | null;
}

// POST /finance/salaries/payments: a month's salary was paid.
export class CreateSalaryPaymentDto {
  @IsInt()
  employeeId: number;

  @Matches(MONTH, { message: MONTH_MESSAGE })
  month: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'Shuma duhet të jetë më e madhe se 0' })
  @Max(1_000_000)
  amountEur: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Data duhet të jetë në formatin yyyy-MM-dd',
  })
  @IsDateString({ strict: true })
  paidAt: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string | null;
}
