import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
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
import { DAY, DAY_MESSAGE } from '../../dto/invoice.dto';

const MAX_CENTS = 999_999_999_999;

export class InvoiceLineDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  qty: number;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  unit?: string | null;

  /** Without TVSH, in cents (may have a fraction of a cent: unit prices). */
  @IsNumber({ maxDecimalPlaces: 2 })
  unitPriceCents: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000)
  discountBp?: number;

  @IsInt()
  netCents: number;
}

/** "Faturë e re": an invoice issued in Pro-Data, added from its PDF. */
export class CreateSalesInvoiceDto {
  /** The official Pro-Data number (required, spec 8.3). */
  @IsString()
  @IsNotEmpty({ message: 'Numri zyrtar (Pro-Data) mungon' })
  @MaxLength(40)
  prodataNo: string;

  /** The këst it is for; left out = "Faturë pa kontratë". */
  @IsOptional()
  @IsInt()
  installmentId?: number | null;

  /** Required without a këst; with one it comes from the contract. */
  @IsOptional()
  @IsInt()
  partnerId?: number | null;

  @IsOptional()
  @IsInt()
  projectId?: number | null;

  @Matches(DAY, { message: DAY_MESSAGE })
  issuedOn: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  netCents: number;

  @IsInt()
  @Min(0)
  @Max(10_000)
  vatBp: number;

  @IsInt()
  @Min(1)
  @Max(MAX_CENTS)
  grossCents: number;

  /** "Data e pritur (opsionale)": only for the forecast. */
  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  expectedOn?: string | null;

  /** As printed on the PDF; not required. */
  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  prodataDueOn?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => InvoiceLineDto)
  lines?: InvoiceLineDto[];

  /** The uploaded PDF (POST /finance/v2/documents first). */
  @IsOptional()
  @IsInt()
  documentId?: number | null;
}

/** "Shëno të paguar", or a receipt with no invoice ("arkëtim pa faturë"). */
export class CreateReceiptDto {
  @Matches(DAY, { message: DAY_MESSAGE })
  paidOn: string;

  @IsInt()
  @Min(1)
  @Max(MAX_CENTS)
  amountCents: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class CreateLooseReceiptDto extends CreateReceiptDto {
  @IsInt()
  partnerId: number;
}

/** Fixes a migrated invoice: its Pro-Data number. */
export class SetProdataNoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  prodataNo: string;
}
