import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

// POST /meetings/draft: raw notes in, a suggested record out. Nothing saved.
export class DraftMeetingDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20_000)
  notes: string;
}

class MeetingTaskDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  title: string;

  @IsOptional()
  @IsInt()
  assigneeId?: number | null;

  @IsOptional()
  @IsDateString()
  dueDate?: string | null;
}

// POST /meetings: the record a person reviewed and confirmed.
// Its action items become real tasks in the same step.
export class CreateMeetingDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsDateString()
  heldAt: string;

  @IsString()
  rawNotes: string;

  @IsOptional()
  @IsString()
  summary?: string | null;

  @IsOptionalNotNull()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  decisions?: string[];

  @IsOptional()
  @IsInt()
  projectId?: number | null;

  @IsOptionalNotNull()
  @IsArray()
  @IsInt({ each: true })
  attendeeIds?: number[];

  @IsOptionalNotNull()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => MeetingTaskDto)
  tasks?: MeetingTaskDto[];
}

// PATCH /meetings/:id: fix a saved record (tasks are edited on /tasks).
export class UpdateMeetingDto {
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @IsOptionalNotNull()
  @IsDateString()
  heldAt?: string;

  @IsOptional()
  @IsString()
  summary?: string | null;

  @IsOptionalNotNull()
  @IsArray()
  @IsString({ each: true })
  decisions?: string[];

  @IsOptional()
  @IsInt()
  projectId?: number | null;

  @IsOptionalNotNull()
  @IsArray()
  @IsInt({ each: true })
  attendeeIds?: number[];
}
