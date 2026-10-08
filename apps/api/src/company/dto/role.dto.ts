import { PartialType } from '@nestjs/mapped-types';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

// The body for POST /roles: a hat someone wears, e.g. "Project Coordinator".
export class CreateRoleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  // Who holds it; null = vacant.
  @IsOptional()
  @IsInt()
  employeeId?: number | null;
}

export class UpdateRoleDto extends PartialType(CreateRoleDto, {
  skipNullProperties: false,
}) {}
