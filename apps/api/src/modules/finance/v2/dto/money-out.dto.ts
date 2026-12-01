import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  FinanceBillDecision,
  FinanceBillTag,
  FinanceSupplierStatus,
  FinanceSupplierType,
} from '@prisma/client';
import { DAY, DAY_MESSAGE } from '../../dto/invoice.dto';

// Phase 2: bills, suppliers, credit notes, supplier payments.

const MAX_CENTS = 999_999_999_999;

export class BillLineDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;

  @IsOptional()
  @IsInt()
  productId?: number | null;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  qty: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  unit?: string | null;

  /** Without TVSH, in cents (a fraction of a cent is allowed: unit prices). */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitPriceCents: number;

  @IsInt()
  @Min(-MAX_CENTS)
  @Max(MAX_CENTS)
  netCents: number;
}

export class CreateBillDto {
  /** An existing supplier, or `newSupplierName` to add one. */
  @IsOptional()
  @IsInt()
  supplierId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  newSupplierName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  newSupplierNui?: string | null;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  supplierNo: string;

  @Matches(DAY, { message: DAY_MESSAGE })
  issuedOn: string;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  receivedOn?: string | null;

  @IsInt()
  @Min(-MAX_CENTS)
  @Max(MAX_CENTS)
  netCents: number;

  @IsInt()
  @Min(-MAX_CENTS)
  @Max(MAX_CENTS)
  vatCents: number;

  @IsInt()
  @Min(-MAX_CENTS)
  @Max(MAX_CENTS)
  grossCents: number;

  @IsEnum(FinanceBillTag)
  tag: FinanceBillTag;

  @IsOptional()
  @IsInt()
  projectId?: number | null;

  @IsOptional()
  @IsInt()
  shipmentId?: number | null;

  @IsOptional()
  @IsInt()
  categoryId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  ibanOnBill?: string | null;

  /** The uploaded file (FinanceDocument of type BILL) to link. */
  @IsOptional()
  @IsInt()
  documentId?: number | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => BillLineDto)
  lines?: BillLineDto[];

  /** The fields the assistant read from the PDF ("lexuar"), kept on the bill. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  readFields?: string[];
}

/** "Ku shkon" and the text can change until an owner decides. */
export class UpdateBillDto {
  @IsOptional()
  @IsEnum(FinanceBillTag)
  tag?: FinanceBillTag;

  @IsOptional()
  @IsInt()
  projectId?: number | null;

  @IsOptional()
  @IsInt()
  categoryId?: number | null;

  @IsOptional()
  @IsInt()
  shipmentId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;
}

export class BillNoteDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  note: string;
}

export class BillDecisionDto {
  @IsEnum(FinanceBillDecision)
  decision: FinanceBillDecision;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;
}

export class CreditNoteDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  number: string;

  @Matches(DAY, { message: DAY_MESSAGE })
  issuedOn: string;

  @IsInt()
  @Min(1)
  @Max(MAX_CENTS)
  grossCents: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  netCents?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;

  @IsOptional()
  @IsInt()
  documentId?: number | null;
}

/** A supplier credit note that is not tied to one bill. */
export class SupplierCreditNoteDto extends CreditNoteDto {
  @IsOptional()
  @IsInt()
  billId?: number | null;
}

export class SupplierPaymentDto {
  @Matches(DAY, { message: DAY_MESSAGE })
  paidOn: string;

  @IsInt()
  @Min(1)
  @Max(MAX_CENTS)
  amountCents: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;

  /** An opening balance row (decision D-12). */
  @IsOptional()
  @IsBoolean()
  isOpening?: boolean;
}

export class CreateSupplierDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsEnum(FinanceSupplierType)
  supplierType?: FinanceSupplierType | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  country?: string;
}

export class UpdateSupplierFiscalDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsEnum(FinanceSupplierType)
  supplierType?: FinanceSupplierType | null;

  @IsOptional()
  @IsEnum(FinanceSupplierStatus)
  status?: FinanceSupplierStatus;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  nui?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  vatNo?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  prodataName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  country?: string;
}

export class SupplierBankAccountDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  iban: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  bank?: string | null;
}

/** "Shëno të verifikuar": who was called and on which number. */
export class VerifyBankAccountDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  note: string;
}
