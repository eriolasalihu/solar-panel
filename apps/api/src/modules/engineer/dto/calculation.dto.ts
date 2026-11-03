import { RoofType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

// The calculator's six inputs (ISolarCalcInput).
export class SolarCalcInputDto {
  @IsNumber({}, { message: 'Konsumi vjetor duhet të jetë numër' })
  @Min(1, { message: 'Konsumi vjetor duhet të jetë më i madh se 0' })
  @Max(100_000_000)
  annualKwh: number;

  @IsNumber({}, { message: 'Prodhimi i qytetit duhet të jetë numër' })
  @Min(1, { message: 'Prodhimi i qytetit duhet të jetë më i madh se 0' })
  @Max(5000)
  cityYield: number;

  @IsNumber({}, { message: 'Sipërfaqja e çatisë duhet të jetë numër' })
  @Min(0, { message: 'Sipërfaqja e çatisë nuk mund të jetë negative' })
  @Max(10_000_000)
  roofAreaM2: number;

  @IsNumber({}, { message: 'Distanca duhet të jetë numër' })
  @Min(0, { message: 'Distanca nuk mund të jetë negative' })
  @Max(100_000)
  distanceM: number;

  // null = the first panel of the catalog.
  @IsOptional()
  @IsInt()
  panelId: number | null;

  // null = the smallest inverter that is big enough.
  @IsOptional()
  @IsInt()
  inverterId: number | null;
}

// POST /engineer/calculations
export class CreateCalculationDto {
  @IsOptional()
  @IsInt()
  projectId: number | null;

  @IsString()
  @IsNotEmpty({ message: 'Shkruani emrin e klientit' })
  @MaxLength(200)
  clientName: string;

  @IsString()
  @IsNotEmpty({ message: 'Zgjidhni qytetin' })
  @MaxLength(60)
  city: string;

  @IsEnum(RoofType)
  roofType: RoofType;

  @ValidateNested()
  @Type(() => SolarCalcInputDto)
  input: SolarCalcInputDto;
}
