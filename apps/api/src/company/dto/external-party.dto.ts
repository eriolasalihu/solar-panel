import { PartialType } from '@nestjs/mapped-types';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

// The body for POST /external-parties: someone outside the company we
// depend on, e.g. "Grid operator", "Freight forwarder and customs broker".
export class CreateExternalPartyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  // The employee who manages this relationship.
  @IsOptional()
  @IsInt()
  managedById?: number | null;
}

export class UpdateExternalPartyDto extends PartialType(
  CreateExternalPartyDto,
  { skipNullProperties: false },
) {}
