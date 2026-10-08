import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

// The body for PATCH /auth/me/password.
// newPassword follows the same rules as RegisterDto.password.
export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @IsString()
  @MinLength(8, { message: 'Fjalëkalimi duhet të ketë të paktën 8 karaktere' })
  @MaxLength(72)
  @Matches(/[A-Za-z]/, {
    message: 'Fjalëkalimi duhet të përmbajë të paktën një shkronjë',
  })
  @Matches(/\d/, {
    message: 'Fjalëkalimi duhet të përmbajë të paktën një numër',
  })
  newPassword: string;
}
