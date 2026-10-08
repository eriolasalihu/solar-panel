import { PartialType } from '@nestjs/mapped-types';
import { DependencyType } from '@prisma/client';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsOptionalNotNull } from '../../common/validators';

// POST /dependencies: "we are waiting on X for Y".
export class CreateDependencyDto {
  // Who: "Grid operator", "Vesa", "Supplier in China".
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  waitingFor: string;

  // What: "connection approval", "signed contract".
  @IsOptional()
  @IsString()
  @MaxLength(300)
  detail?: string | null;

  @IsEnum(DependencyType)
  type: DependencyType;

  // Defaults to now.
  @IsOptionalNotNull()
  @IsDateString()
  since?: string;

  @IsOptional()
  @IsInt()
  projectId?: number | null;

  // Our person chasing it.
  @IsOptional()
  @IsInt()
  ownerId?: number | null;
}

// PATCH /dependencies/:id: { "resolved": true } closes it.
export class UpdateDependencyDto extends PartialType(CreateDependencyDto, {
  skipNullProperties: false,
}) {
  @IsOptionalNotNull()
  @IsBoolean()
  resolved?: boolean;
}

// POST /dependencies/:id/follow-ups: log that someone chased it.
export class CreateFollowUpDto {
  @IsOptional()
  @IsString()
  message?: string;
}
