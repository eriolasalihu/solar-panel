import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

// The body for PATCH /auth/users/:id/password (admins only).
// newPassword follows the same rules as RegisterDto.password.
export class ResetPasswordDto {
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
