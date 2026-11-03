import {
  DealOutcome,
  DealPhase,
  GridConnection,
  PartnerType,
  SiteType,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';
import { DAY, DAY_MESSAGE } from '../../stock/stock.utils';

// A client typed in on the "Projekt i ri" form; becomes a Partner.
export class NewClientDto {
  @IsString()
  @IsNotEmpty({ message: 'Shkruani emrin e klientit të ri' })
  @MaxLength(150)
  name: string;

  @IsEnum(PartnerType)
  type: PartnerType;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string | null;

  @IsOptional()
  @IsEmail({}, { message: 'Email-i i klientit nuk është i vlefshëm' })
  email?: string | null;
}

// The body for POST /projects. The client is either an existing partner
// (partnerId) or a new one (newClient), exactly one of the two. Optional
// fields also accept null, which clears them on PATCH.
export class CreateProjectDto {
  @IsString()
  @IsNotEmpty({ message: 'Shkruani titullin e projektit' })
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsInt()
  partnerId?: number | null;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => NewClientDto)
  newClient?: NewClientDto | null;

  // Default HOME.
  @IsOptionalNotNull()
  @IsEnum(SiteType)
  siteType?: SiteType;

  // e.g. "hala tregtare"
  @IsOptional()
  @IsString()
  @MaxLength(200)
  siteDescription?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string | null;

  // System size in kilowatts, max 2 decimals.
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'capacityKw duhet të jetë numër me më së shumti 2 decimale' },
  )
  @Min(0)
  @Max(99_999_999)
  capacityKw?: number | null;

  // Battery size in kWh, max 2 decimals.
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'batteryKwh duhet të jetë numër me më së shumti 2 decimale' },
  )
  @Min(0)
  @Max(999_999)
  batteryKwh?: number | null;

  // Contract value in EUR, max 2 decimals.
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'valueEur duhet të jetë shumë me më së shumti 2 decimale' },
  )
  @Min(0)
  @Max(9_999_999_999)
  valueEur?: number | null;

  // "Përgjegjës": the employee who owns the project.
  @IsOptional()
  @IsInt()
  managerId?: number | null;

  // Deadline of the current stage (yyyy-MM-dd).
  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  stageDueAt?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  contactName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  contactPhone?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  monthlyConsumptionKwh?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string | null;

  // ---------- Technical details (also on "Projekt i ri") ----------

  @IsOptional()
  @IsString()
  @MaxLength(500)
  roofDescription?: string | null;

  // e.g. "96 × 550 W"
  @IsOptional()
  @IsString()
  @MaxLength(200)
  panels?: string | null;

  // e.g. "On-grid, trefazor"
  @IsOptional()
  @IsString()
  @MaxLength(200)
  inverter?: string | null;

  // Default ON_GRID.
  @IsOptionalNotNull()
  @IsEnum(GridConnection)
  connection?: GridConnection;

  // e.g. "Ekipi i kontraktorit"
  @IsOptional()
  @IsString()
  @MaxLength(200)
  installer?: string | null;

  // "Fillimi" / "Dorëzimi".
  @IsOptional()
  @IsDateString()
  startDate?: string | null;

  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  // OPEN while running; WON / LOST closes the project.
  @IsOptionalNotNull()
  @IsEnum(DealOutcome)
  outcome?: DealOutcome;

  // Older pages (the phase board) still send the phase directly. The
  // workspace moves projects with POST /projects/:id/stage instead.
  @IsOptionalNotNull()
  @IsEnum(DealPhase)
  phase?: DealPhase;
}
