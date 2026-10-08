import { PartialType } from '@nestjs/mapped-types';
import { GridConnection } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { IsOptionalNotNull } from '../../common/validators';
import { CreateProjectDto } from './create-project.dto';

// PATCH /projects/:id: the create fields (all optional) plus the technical
// details filled in later. The stage is changed with POST /projects/:id/stage.
export class UpdateProjectDto extends PartialType(CreateProjectDto, {
  skipNullProperties: false,
}) {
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

  @IsOptionalNotNull()
  @IsEnum(GridConnection)
  connection?: GridConnection;

  // e.g. "Ekipi i kontraktorit"
  @IsOptional()
  @IsString()
  @MaxLength(200)
  installer?: string | null;

  // Typed by hand; null = back to the first open checklist item.
  @IsOptional()
  @IsString()
  @MaxLength(300)
  nextStep?: string | null;
}
