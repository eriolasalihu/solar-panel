import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

// The body for POST /auth/login.
export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
