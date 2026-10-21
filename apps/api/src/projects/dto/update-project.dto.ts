import { PartialType } from '@nestjs/mapped-types';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { CreateProjectDto } from './create-project.dto';

// PATCH /projects/:id: the create fields (all optional, the technical
// details included) plus the next step. The stage is changed with
// POST /projects/:id/stage.
export class UpdateProjectDto extends PartialType(CreateProjectDto, {
  skipNullProperties: false,
}) {
  // Typed by hand; null = back to the first open checklist item.
  @IsOptional()
  @IsString()
  @MaxLength(300)
  nextStep?: string | null;
}
