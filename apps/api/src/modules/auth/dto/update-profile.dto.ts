import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

// The body for PATCH /auth/me. Send only the fields you want to change.
export class UpdateProfileDto {
  @IsOptionalNotNull()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName?: string;

  @IsOptionalNotNull()
  @IsEmail()
  email?: string;

  // "This is me" in Company structure; null unlinks.
  @IsOptional()
  @IsInt()
  employeeId?: number | null;
}
