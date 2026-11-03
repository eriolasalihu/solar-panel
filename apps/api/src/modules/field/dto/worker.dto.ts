import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

const PIN = /^\d{4,6}$/;
const PIN_MESSAGE = 'PIN-i ka 4 deri në 6 shifra';

// POST /field/workers. The name may come as fullName or name.
export class CreateWorkerDto {
  @IsOptionalNotNull()
  @IsString()
  @MinLength(2, { message: 'Shkruani emrin e punëtorit' })
  @MaxLength(100)
  fullName?: string;

  @IsOptionalNotNull()
  @IsString()
  @MinLength(2, { message: 'Shkruani emrin e punëtorit' })
  @MaxLength(100)
  name?: string;

  @IsString()
  @IsNotEmpty({ message: 'Shkruani numrin e telefonit' })
  @MaxLength(30)
  phone: string;

  @IsOptional()
  @IsInt()
  contractorId?: number | null;

  @IsString()
  @Matches(PIN, { message: PIN_MESSAGE })
  pin: string;

  @IsOptionalNotNull()
  @IsBoolean()
  active?: boolean;

  @IsOptionalNotNull()
  @IsArray()
  @ArrayMaxSize(50)
  @IsInt({ each: true })
  projectIds?: number[];
}

// PATCH /field/workers/:id (send what changes; projectIds replaces the list)
export class UpdateWorkerDto {
  @IsOptionalNotNull()
  @IsString()
  @MinLength(2, { message: 'Shkruani emrin e punëtorit' })
  @MaxLength(100)
  fullName?: string;

  @IsOptionalNotNull()
  @IsString()
  @MinLength(2, { message: 'Shkruani emrin e punëtorit' })
  @MaxLength(100)
  name?: string;

  @IsOptionalNotNull()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsInt()
  contractorId?: number | null;

  @IsOptionalNotNull()
  @IsString()
  @Matches(PIN, { message: PIN_MESSAGE })
  pin?: string;

  @IsOptionalNotNull()
  @IsBoolean()
  active?: boolean;

  @IsOptionalNotNull()
  @IsArray()
  @ArrayMaxSize(50)
  @IsInt({ each: true })
  projectIds?: number[];

  // Required with active: false (from the app's confirmation dialog).
  @IsOptional()
  @IsBoolean()
  confirm?: boolean;
}

// POST /field/workers/:id/reset-pin
export class ResetPinDto {
  @IsString()
  @Matches(PIN, { message: PIN_MESSAGE })
  pin: string;
}

// POST/PATCH /field/contractors
export class SaveContractorDto {
  @IsOptionalNotNull()
  @IsString()
  @MinLength(2, { message: 'Shkruani emrin e kontraktorit' })
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  contactName?: string | null;

  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string | null;
}
