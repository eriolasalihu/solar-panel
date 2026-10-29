import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

const BODY_MAX = 20_000;

// Sent as JSON or as multipart/form-data (with photos), where every value
// arrives as text: these turn "12" / "true" back into a number / boolean.
const optionalNumber = ({ value }: { value: unknown }) =>
  value === '' || value === null || value === undefined
    ? undefined
    : Number(value);
const optionalBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

// POST /engineer/notes: a note in the engineer's notebook. The text may be
// empty when photos come with it (a photo taken straight as a note).
export class CreateEngineerNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(BODY_MAX)
  body?: string;

  @Transform(optionalBoolean)
  @IsOptionalNotNull()
  @IsBoolean()
  pinned?: boolean;

  // The project it is about; none = a general note.
  @Transform(optionalNumber)
  @IsOptional()
  @IsInt({ message: 'Zgjidhni projektin' })
  projectId?: number | null;
}

// PATCH /engineer/notes/:id: any of the fields. The text may be emptied
// only while the note has a photo.
export class UpdateEngineerNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string | null;

  @IsOptionalNotNull()
  @IsString()
  @MaxLength(BODY_MAX)
  body?: string;

  @IsOptionalNotNull()
  @IsBoolean()
  pinned?: boolean;

  @IsOptional()
  @IsInt({ message: 'Zgjidhni projektin' })
  projectId?: number | null;
}
