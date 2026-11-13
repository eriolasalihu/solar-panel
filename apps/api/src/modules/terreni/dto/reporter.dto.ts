import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';
import type {
  ReporterInput,
  ReporterPatchInput,
} from '../shared/terreni-types';

// The field reporters' logins (phone + PIN): POST / PATCH /terreni/reporters.
// A reporter belongs to one project (TerreniMember RAPORTUES).

const PIN = /^\d{4,6}$/;
const PIN_MESSAGE = 'PIN-i ka 4 deri në 6 shifra';

const trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

export class CreateReporterDto implements ReporterInput {
  @trim()
  @IsString()
  @MinLength(2, { message: 'Shkruani emrin e raportuesit' })
  @MaxLength(100)
  fullName: string;

  @IsString()
  @IsNotEmpty({ message: 'Shkruani numrin e telefonit' })
  @MaxLength(30)
  phone: string;

  @IsString()
  @Matches(PIN, { message: PIN_MESSAGE })
  pin: string;

  @IsOptional()
  @IsInt()
  contractorId?: number | null;

  /** The project he reports for (RAPORTUES); left out = not attached yet. */
  @IsOptional()
  @IsInt()
  projectId?: number | null;
}

export class UpdateReporterDto implements ReporterPatchInput {
  @IsOptionalNotNull()
  @trim()
  @IsString()
  @MinLength(2, { message: 'Shkruani emrin e raportuesit' })
  @MaxLength(100)
  fullName?: string;

  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty({ message: 'Shkruani numrin e telefonit' })
  @MaxLength(30)
  phone?: string;

  /** A new PIN; also lifts a lockout. */
  @IsOptionalNotNull()
  @IsString()
  @Matches(PIN, { message: PIN_MESSAGE })
  pin?: string;

  @IsOptional()
  @IsInt()
  contractorId?: number | null;

  @IsOptionalNotNull()
  @IsBoolean()
  active?: boolean;

  /** null: taken off his project. */
  @IsOptional()
  @IsInt()
  projectId?: number | null;

  // Required with active: false (from the app's confirmation dialog).
  @IsOptional()
  @IsBoolean()
  confirm?: boolean;
}
