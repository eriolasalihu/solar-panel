import { PartialType } from '@nestjs/mapped-types';
import { DealPhase } from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsOptionalNotNull } from '../../common/validators';

// PATCH /process/phases/:phase: edit a phase's description and checklist.
export class UpdatePhaseInfoDto {
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty()
  description?: string;

  @IsOptionalNotNull()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  checklist?: string[];
}

// POST /process/duties: "who does what" in a phase. Exactly one of roleId
// or externalPartyId must be set (checked in the service).
export class CreatePhaseDutyDto {
  @IsEnum(DealPhase)
  phase: DealPhase;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  duty: string;

  @IsOptionalNotNull()
  @IsBoolean()
  isLead?: boolean;

  @IsOptionalNotNull()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsInt()
  roleId?: number | null;

  @IsOptional()
  @IsInt()
  externalPartyId?: number | null;
}

export class UpdatePhaseDutyDto extends PartialType(CreatePhaseDutyDto, {
  skipNullProperties: false,
}) {}

// POST /templates
export class CreateTemplateDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  // null = usable in any phase.
  @IsOptional()
  @IsEnum(DealPhase)
  phase?: DealPhase | null;

  @IsOptional()
  @IsString()
  subject?: string | null;

  @IsString()
  @IsNotEmpty()
  body: string;
}

export class UpdateTemplateDto extends PartialType(CreateTemplateDto, {
  skipNullProperties: false,
}) {}

// POST /templates/:id/render: fill a template for one deal.
export class RenderTemplateDto {
  @IsOptionalNotNull()
  @IsInt()
  projectId?: number;
}
