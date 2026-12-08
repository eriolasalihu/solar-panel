import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  AbsenceKind,
  ContractKind,
  ContractType,
  Department,
  EmployeeDocKind,
  LejeReason,
  PayMethod,
} from '@prisma/client';

// Request bodies of /employee-profile. These check the shape;
// EmployeeProfileService checks who may and the meaning.

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MESSAGE = 'Data duhet të jetë në formatin yyyy-MM-dd';
/** Empty strings from a form mean "no value". */
const emptyToNull = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? null : value,
  );
/** Multipart fields arrive as strings: "40" → 40, "" → null. */
const toInt = () =>
  Transform(({ value }: { value: unknown }) => {
    if (value === '' || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : value;
  });

/** Ndrysho profilin (owners): the header's facts. */
export class UpdateHeaderDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  role?: string;

  @IsOptional()
  @IsEnum(Department)
  department?: Department;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  reportsToId?: number | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsEmail({}, { message: 'Email-i i punës nuk është i vlefshëm' })
  email?: string | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(40)
  phone?: string | null;
}

/** "Shëno si të larguar" (rule A-8). */
export class LeaveCompanyDto {
  @Matches(DAY, { message: DAY_MESSAGE })
  leftOn!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

/** Profili personal. The employee may send only the contact fields. */
export class UpdatePersonalDto {
  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(160)
  legalName?: string | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @Matches(DAY, { message: DAY_MESSAGE })
  bornOn?: string | null;

  /** Plain on the way in, encrypted at rest; never sent back whole. */
  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @Matches(/^[0-9 ]{6,20}$/, {
    message: 'Numri personal duhet të ketë vetëm shifra',
  })
  personalNo?: string | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(300)
  address?: string | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(40)
  privatePhone?: string | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsEmail({}, { message: 'Email-i privat nuk është i vlefshëm' })
  privateEmail?: string | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(120)
  emergencyName?: string | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(60)
  emergencyRelation?: string | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(40)
  emergencyPhone?: string | null;
}

/** "+ Shto" under Arsimi (owners). */
export class CreateEducationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  degree!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  field?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  school!: string;

  @IsOptional()
  @toInt()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(1950)
  @Max(2100)
  year?: number | null;
}

/** A new contract or annex (multipart: the fields plus an optional "file"). */
export class CreateContractDto {
  @IsEnum(ContractKind)
  kind!: ContractKind;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsEnum(ContractType)
  type?: ContractType | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(60)
  number?: string | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @Matches(DAY, { message: DAY_MESSAGE })
  signedOn?: string | null;

  @Matches(DAY, { message: DAY_MESSAGE })
  startsOn!: string;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @Matches(DAY, { message: DAY_MESSAGE })
  endsOn?: string | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @Matches(DAY, { message: DAY_MESSAGE })
  probationEndsOn?: string | null;

  @IsOptional()
  @toInt()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(60)
  hoursPerWeek?: number | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(160)
  workplace?: string | null;

  @IsOptional()
  @toInt()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(180)
  noticeDays?: number | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

/** Përgjegjësitë: the whole list, in order (owners). */
export class UpdateDutiesDto {
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(300, { each: true })
  @Type(() => String)
  lines!: string[];
}

/** "Ngarko dokument" (multipart: kind, optional note, and "file"). */
export class UploadDocumentDto {
  @IsEnum(EmployeeDocKind)
  kind!: EmployeeDocKind;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

/** Cancelling a wrong row: a note is required (rule A-8). */
export class CancelDto {
  @IsString()
  @MinLength(3, { message: 'Shkruani pse anulohet' })
  @MaxLength(500)
  note!: string;
}

// ---------- Pushimet dhe mungesat (phase 2) ----------

/** "2026-12-28,2026-12-29" or a repeated field (multipart) → a list. */
const toDayList = () =>
  Transform(({ value }: { value: unknown }) => {
    if (value === undefined || value === null || value === '') return [];
    if (Array.isArray(value)) return value as unknown[];
    if (typeof value === 'string') {
      const t = value.trim();
      if (t.startsWith('[')) {
        try {
          return JSON.parse(t) as unknown;
        } catch {
          return value;
        }
      }
      return t
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    }
    return value;
  });

/** Kind and dates: what the engine needs for the chips and the checks. */
export class LeavePreviewDto {
  @IsEnum(AbsenceKind)
  kind!: AbsenceKind;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_, v) => v !== null)
  @IsEnum(LejeReason)
  lejeReason?: LejeReason | null;

  @Matches(DAY, { message: DAY_MESSAGE })
  fromOn!: string;

  @Matches(DAY, { message: DAY_MESSAGE })
  toOn!: string;

  @IsOptional()
  @toDayList()
  @IsArray()
  @ArrayMaxSize(400)
  @Matches(DAY, { each: true, message: DAY_MESSAGE })
  excludedDates?: string[];
}

/**
 * Shto mungesë (owners, approved at once), Kërko pushim and Jam i sëmurë
 * (the employee). multipart: these fields and an optional doctor's paper.
 */
export class CreateAbsenceDto extends LeavePreviewDto {
  @IsOptional()
  @toInt()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  coveredById?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

/** Aprovo / Refuzo: an optional word for the employee. */
export class DecideAbsenceDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

/** The year's days for one person (owners): never below the default. */
export class LeaveEntitlementDto {
  @Type(() => Number)
  @IsInt()
  @Min(2020)
  @Max(2100)
  year!: number;

  /** null: back to the engine's default. */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @Min(0)
  @Max(60)
  annualDays?: number | null;

  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @Max(30)
  extraDays?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  extraReason?: string;

  /** Days carried in from last year; null: computed by the engine. */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @Min(0)
  @Max(60)
  carriedOverDays?: number | null;
}

export class CreateHolidayDto {
  @Matches(DAY, { message: DAY_MESSAGE })
  onDate!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;
}

export class ConfirmHolidaysDto {
  @Type(() => Number)
  @IsInt()
  @Min(2020)
  @Max(2100)
  year!: number;
}

// ---------- Phase 3: Paga dhe bonuset, certificates ----------

/** Ndrysho pagën (owners). Multipart: the fields and an optional annex "file". */
export class CreateSalaryDto {
  /** Gross a month, in cents (B-6). */
  @toInt()
  @IsInt({ message: 'Shuma duhet të jetë në centë, numër i plotë' })
  @Min(1)
  @Max(100_000_00)
  grossCents!: number;

  @Matches(DAY, { message: DAY_MESSAGE })
  fromOn!: string;

  @IsString()
  @MinLength(2, { message: 'Shkruani arsyen' })
  @MaxLength(300)
  reason!: string;
}

/** + Shto bonus (owners). */
export class CreateBonusDto {
  @toInt()
  @IsInt({ message: 'Shuma duhet të jetë në centë, numër i plotë' })
  @Min(1)
  @Max(100_000_00)
  amountCents!: number;

  @Matches(DAY, { message: DAY_MESSAGE })
  paidOn!: string;

  @IsString()
  @MinLength(2, { message: 'Shkruani arsyen' })
  @MaxLength(300)
  reason!: string;
}

/** The pay method (owners). The account is stored encrypted. */
export class UpdatePayDetailsDto {
  @IsOptional()
  @IsEnum(PayMethod)
  method?: PayMethod;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @MaxLength(80)
  bank?: string | null;

  /** The full account (IBAN); null removes it. Never sent back. */
  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @Matches(/^[A-Za-z0-9 ]{6,40}$/, {
    message: 'Llogaria përmban vetëm shkronja dhe numra',
  })
  account?: string | null;

  /** Basis points: 500 = 5%. */
  @IsOptional()
  @toInt()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(5000)
  pensionEmployeeBp?: number | null;

  @IsOptional()
  @toInt()
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(0)
  @Max(5000)
  pensionEmployerBp?: number | null;
}

/** + Shto certifikatë (the employee or an owner). Multipart, optional "file". */
export class CreateCertificateDto {
  @IsString()
  @MinLength(2, { message: 'Shkruani emrin e certifikatës' })
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @Matches(DAY, { message: DAY_MESSAGE })
  issuedOn?: string | null;

  @IsOptional()
  @emptyToNull()
  @ValidateIf((_o, v) => v !== null)
  @Matches(DAY, { message: DAY_MESSAGE })
  expiresOn?: string | null;
}
