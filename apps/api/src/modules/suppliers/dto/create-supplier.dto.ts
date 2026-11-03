import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

// What the client must send to POST /suppliers.
export class CreateSupplierDto {
  // Required: must be text and not empty
  @IsString()
  @IsNotEmpty()
  name: string;

  // Optional: if missing, the database uses "China" (see schema.prisma)
  @IsOptionalNotNull()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  contactName?: string;

  // Optional, but if sent it must look like an email
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
