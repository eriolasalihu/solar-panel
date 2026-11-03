import { ChecklistState, ProjectStage } from '@prisma/client';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

// POST /projects/:id/checklist: a new line at the end of a stage's list.
export class CreateChecklistItemDto {
  @IsEnum(ProjectStage)
  stage: ProjectStage;

  @IsString()
  @IsNotEmpty({ message: 'Shkruani përshkrimin e pikës' })
  @MaxLength(200)
  label: string;
}

// PATCH /projects/checklist/:itemId
export class UpdateChecklistItemDto {
  @IsOptionalNotNull()
  @IsEnum(ChecklistState)
  state?: ChecklistState;

  // e.g. "64 nga 96"
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;

  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty({ message: 'Shkruani përshkrimin e pikës' })
  @MaxLength(200)
  label?: string;
}

// POST /projects/:id/stage-notes: what happened in a stage.
export class CreateStageNoteDto {
  @IsEnum(ProjectStage)
  stage: ProjectStage;

  @IsString()
  @IsNotEmpty({ message: 'Shkruani çfarë ndodhi' })
  @MaxLength(2000)
  text: string;
}
