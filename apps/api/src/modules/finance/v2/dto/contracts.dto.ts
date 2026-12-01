import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  FinanceContractStatus,
  FinanceContractType,
  FinanceInstallmentSignal,
} from '@prisma/client';
import { DAY, DAY_MESSAGE } from '../../dto/invoice.dto';

// Financa v2 money crosses the API as integer cents (no float anywhere);
// rates as basis points (1800 = 18%).
const MAX_CENTS = 999_999_999_999;

export class InstallmentPlanDto {
  /** Present when the këst already exists (kept, not replaced). */
  @IsOptional()
  @IsInt()
  id?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  label: string;

  /** null for a këst that comes from an annex. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10_000)
  shareBp: number | null;

  @IsInt()
  @Min(1)
  @Max(MAX_CENTS)
  amountGrossCents: number;

  @IsEnum(FinanceInstallmentSignal)
  signal: FinanceInstallmentSignal;

  /** For PHASE: "terreni:F7" or "checklist:5.3". */
  @ValidateIf((o: InstallmentPlanDto) => o.signal === 'PHASE')
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  phaseRef?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  expectedOn?: string | null;
}

export class CreateContractDto {
  @IsEnum(FinanceContractType)
  type: FinanceContractType;

  /** Left out = next "KT-<year>-NNN". */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  number?: string;

  /** Required for a client contract; the client defaults to its partner. */
  @IsOptional()
  @IsInt()
  projectId?: number | null;

  @IsOptional()
  @IsInt()
  partnerId?: number | null;

  @IsOptional()
  @IsInt()
  supplierId?: number | null;

  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  netCents: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000)
  vatBp?: number;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  signedOn?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  endsOn?: string | null;

  @IsOptional()
  @IsEnum(FinanceContractStatus)
  status?: FinanceContractStatus;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  terms?: string | null;

  /** Client contracts: the këste (shares 100%, amounts = gross). */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => InstallmentPlanDto)
  installments?: InstallmentPlanDto[];
}

export class UpdateContractDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  number?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CENTS)
  netCents?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000)
  vatBp?: number;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  signedOn?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  endsOn?: string | null;

  @IsOptional()
  @IsEnum(FinanceContractStatus)
  status?: FinanceContractStatus;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  terms?: string | null;
}

export class ReplacePlanDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => InstallmentPlanDto)
  installments: InstallmentPlanDto[];
}

export class CreateAnnexDto {
  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  signedOn?: string | null;

  /** May be negative. */
  @IsInt()
  @Min(-MAX_CENTS)
  @Max(MAX_CENTS)
  netChangeCents: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;

  /** Adds a këst for the annex (its gross), with this signal. */
  @IsOptional()
  @IsEnum(FinanceInstallmentSignal)
  addInstallmentSignal?: FinanceInstallmentSignal;
}

export class InstallmentExpectedDto {
  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  expectedOn: string | null;
}

export class CancelDto {
  @IsString()
  @IsNotEmpty({ message: 'Shkruaj pse anulohet' })
  @MaxLength(500)
  note: string;
}

/** A bank guarantee on a contract (spec 8.7, D-8). */
export class CreateGuaranteeDto {
  @IsString()
  @IsNotEmpty({ message: 'Shkruaj bankën' })
  @MaxLength(120)
  bankName: string;

  /** What it is for: "Kryerja e punëve", "Kthimi i avansit", … */
  @IsString()
  @IsNotEmpty({ message: 'Shkruaj llojin e garancisë' })
  @MaxLength(120)
  kind: string;

  @IsInt()
  @Min(1)
  @Max(MAX_CENTS)
  amountCents: number;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  issuedOn?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  expiresOn?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;
}
