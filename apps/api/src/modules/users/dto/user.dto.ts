import { StockRole, TerreniRole } from '@prisma/client';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

// POST /users: an office login (email + password). Field workers (phone +
// PIN, the Terreni reporters) are made through /terreni/reporters.
export class CreateUserDto {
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

  // What they may do: Administrator, Menaxher i stokut, Punonjës, Vetëm shikim.
  @IsEnum(StockRole)
  role: StockRole;

  // The person in Company structure this login belongs to (optional).
  @IsOptional()
  @IsInt()
  employeeId?: number | null;

  // The place in Terreni: INXHINIER (Rroni), INXHINIER_ASISTENT (Agoni),
  // LEXUES (read-only) or NONE. Admins need none.
  @IsOptional()
  @IsEnum(TerreniRole, {
    message:
      'Roli në Terreni duhet të jetë NONE, LEXUES, INXHINIER_ASISTENT ose INXHINIER',
  })
  terreniRole?: TerreniRole;

  // "Financa" in Stoku doganor: pays customs, enters the DUD, sets the
  // rates and sees the amounts (customs.permissions.ts).
  @IsOptional()
  @IsBoolean()
  customsFinance?: boolean;
}

// PATCH /users/:id: every field optional. employeeId null unlinks.
export class UpdateUserDto {
  @IsOptionalNotNull()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName?: string;

  @IsOptionalNotNull()
  @IsEmail()
  email?: string;

  @IsOptionalNotNull()
  @IsEnum(StockRole)
  role?: StockRole;

  @IsOptional()
  @IsInt()
  employeeId?: number | null;

  @IsOptionalNotNull()
  @IsEnum(TerreniRole, {
    message:
      'Roli në Terreni duhet të jetë NONE, LEXUES, INXHINIER_ASISTENT ose INXHINIER',
  })
  terreniRole?: TerreniRole;

  @IsOptionalNotNull()
  @IsBoolean()
  customsFinance?: boolean;

  // false: can't log in any more (history keeps the name). Needs confirm.
  @IsOptionalNotNull()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsBoolean()
  confirm?: boolean;
}
