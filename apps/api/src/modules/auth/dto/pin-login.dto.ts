import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

// The body for POST /auth/pin-login (field workers: phone + PIN).
// The phone is normalised in the service ("044 111 222" = "+38344111222").
export class PinLoginDto {
  @IsString()
  @MinLength(6, { message: 'Shkruani numrin e telefonit' })
  @MaxLength(30)
  phone: string;

  @IsString()
  @Matches(/^\d{4,6}$/, { message: 'PIN-i ka 4 deri në 6 shifra' })
  pin: string;
}
