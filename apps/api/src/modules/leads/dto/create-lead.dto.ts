import { LeadSource, LeadStatus, PartnerType } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

// Statuses you can set by hand. CONVERTED is only set by POST /leads/:id/convert,
// so a lead is never marked converted without an actual partner behind it.
const EDITABLE_LEAD_STATUSES = [
  LeadStatus.NEW,
  LeadStatus.CONTACTED,
  LeadStatus.QUALIFIED,
  LeadStatus.LOST,
] as const;

// The body for POST /leads. Optional fields also accept null (clears on PATCH).
export class CreateLeadDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  fullName: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  company?: string | null;

  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @IsString()
  phone?: string | null;

  @IsOptional()
  @IsString()
  city?: string | null;

  // What kind of partner they'd become (home, business, …). Default RESIDENTIAL.
  @IsOptionalNotNull()
  @IsEnum(PartnerType)
  partnerType?: PartnerType;

  // Where the lead came from. Default OTHER.
  @IsOptionalNotNull()
  @IsEnum(LeadSource)
  source?: LeadSource;

  @IsOptionalNotNull()
  @IsIn(EDITABLE_LEAD_STATUSES, {
    message: `status duhet të jetë një nga: ${EDITABLE_LEAD_STATUSES.join(', ')} (për konvertim përdorni /convert)`,
  })
  status?: LeadStatus;

  // Rough system size they asked about, in kW. Max 2 decimals.
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'estimatedKw duhet të jetë numër me më së shumti 2 decimale' },
  )
  @Min(0)
  @Max(99_999_999)
  estimatedKw?: number | null;

  @IsOptional()
  @IsString()
  notes?: string | null;
}
