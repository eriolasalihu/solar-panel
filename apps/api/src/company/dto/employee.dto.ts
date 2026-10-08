import { PartialType } from '@nestjs/mapped-types';
import { Department } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

// The body for POST /employees: a person in the company.
export class CreateEmployeeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName: string;

  // Needed to receive the weekly report by email.
  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @IsString()
  phone?: string | null;

  @IsEnum(Department)
  department: Department;

  // Short title shown under the name, e.g. "Owner", "Engineer".
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  role: string;

  @IsOptional()
  @IsString()
  responsibilities?: string | null;
}

export class UpdateEmployeeDto extends PartialType(CreateEmployeeDto, {
  skipNullProperties: false,
}) {}
