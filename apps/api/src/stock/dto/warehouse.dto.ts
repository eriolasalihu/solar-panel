import { PartialType } from '@nestjs/mapped-types';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

// POST /stock/warehouses
export class CreateWarehouseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}

// PATCH /stock/warehouses/:id
export class UpdateWarehouseDto extends PartialType(CreateWarehouseDto, {
  skipNullProperties: false,
}) {}
