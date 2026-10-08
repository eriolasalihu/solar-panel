import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

// The body for POST /auth/register.
// Same rules as the frontend form (solar-panel-company/src/schema/authSchema.ts).
export class RegisterDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8, { message: 'Fjalëkalimi duhet të ketë të paktën 8 karaktere' })
  // bcrypt only uses the first 72 bytes, so longer passwords add nothing.
  @MaxLength(72)
  @Matches(/[A-Za-z]/, {
    message: 'Fjalëkalimi duhet të përmbajë të paktën një shkronjë',
  })
  @Matches(/\d/, {
    message: 'Fjalëkalimi duhet të përmbajë të paktën një numër',
  })
  password: string;
}
