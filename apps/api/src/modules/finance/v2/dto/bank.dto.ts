import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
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
import { FinanceBankLinkKind } from '@prisma/client';
import { DAY, DAY_MESSAGE } from '../../dto/invoice.dto';

// Phase 3: bank, loan, overdraft, planned payments, tax calendar.

const MAX_CENTS = 999_999_999_999;

export class ProposeBankImportDto {
  @IsInt()
  documentId: number;

  @IsInt()
  bankAccountId: number;
}

export class BankAccountDto {
  @IsOptional()
  @IsInt()
  @Min(-MAX_CENTS)
  @Max(MAX_CENTS)
  openingCents?: number;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  openingOn?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  iban?: string | null;
}

export class LinkBankLineDto {
  @IsEnum(FinanceBankLinkKind)
  kind: FinanceBankLinkKind;

  /** RECEIPT: the client. */
  @IsOptional()
  @IsInt()
  partnerId?: number | null;

  /** SUPPLIER_PAYMENT: the supplier, or a new one by name. */
  @IsOptional()
  @IsInt()
  supplierId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  newSupplierName?: string | null;

  @IsOptional()
  @IsInt()
  loanId?: number | null;

  /** Remember Kontoja + Subjekti → this link for the next imports. */
  @IsOptional()
  @IsBoolean()
  remember?: boolean;
}

export class LoanRowDto {
  @IsInt()
  @Min(1)
  no: number;

  @Matches(DAY, { message: DAY_MESSAGE })
  dueOn: string;

  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  paymentCents: number;

  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  interestCents: number;

  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  principalCents: number;

  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  balanceCents: number;
}

export class ReadLoanPlanDto {
  @IsInt()
  documentId: number;
}

export class CreateLoanDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  bank: string;

  /** How the loan is written in the bank Excel (Subjekti or account name). */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  bankSubject?: string | null;

  @IsInt()
  @Min(1)
  @Max(MAX_CENTS)
  principalCents: number;

  @IsInt()
  @Min(0)
  @Max(10_000)
  rateBp: number;

  @IsInt()
  @Min(1)
  @Max(600)
  months: number;

  @IsOptional()
  @IsInt()
  documentId?: number | null;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(600)
  @ValidateNested({ each: true })
  @Type(() => LoanRowDto)
  rows: LoanRowDto[];
}

export class NewLoanPlanDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_CENTS)
  principalCents?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000)
  rateBp?: number;

  @IsOptional()
  @IsInt()
  documentId?: number | null;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(600)
  @ValidateNested({ each: true })
  @Type(() => LoanRowDto)
  rows: LoanRowDto[];
}

export class UpdateLoanDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  bankSubject?: string | null;
}

export class MarkLoanLinePaidDto {
  @Matches(DAY, { message: DAY_MESSAGE })
  paidOn: string;
}

export class OverdraftDto {
  @IsInt()
  bankAccountId: number;

  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  limitCents: number;

  @IsInt()
  @Min(0)
  @Max(10_000)
  rateBp: number;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  endsOn?: string | null;
}

export class PlannedPaymentDto {
  @Matches(DAY, { message: DAY_MESSAGE })
  plannedOn: string;

  /** "Data ose muaji": only the month is known. */
  @IsOptional()
  @IsBoolean()
  monthOnly?: boolean;

  @IsInt()
  @Min(1)
  @Max(MAX_CENTS)
  amountCents: number;

  @IsString()
  @IsNotEmpty({ message: 'Shkruaj për çfarë është pagesa' })
  @MaxLength(300)
  whatFor: string;

  @IsOptional()
  @IsInt()
  supplierId?: number | null;
}

export class TaxDeadlineDto {
  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  dueOn?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  label?: string;
}

export class KartelaCompareDto {
  @IsInt()
  documentId: number;
}
