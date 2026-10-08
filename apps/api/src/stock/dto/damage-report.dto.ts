import { DamageLocation, DamageStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

// A blank form field ("") means "not sent".
const optionalNumber = ({ value }: { value: unknown }) =>
  value === '' || value === null || value === undefined
    ? undefined
    : Number(value);

// POST /stock/damage — multipart/form-data, so the numbers arrive as text
// (@Type turns them into numbers; the route's pipe has transform on).
export class CreateDamageReportDto {
  @Type(() => Number)
  @IsInt({ message: 'Zgjidhni produktin' })
  @Min(1, { message: 'Zgjidhni produktin' })
  productId: number;

  @Type(() => Number)
  @IsInt({ message: 'Sasia duhet të jetë numër i plotë' })
  @Min(1, { message: 'Sasia duhet të jetë më e madhe se 0' })
  @Max(10_000_000)
  quantity: number;

  @IsEnum(DamageLocation, {
    message: 'Zgjidhni ku u gjet dëmi (ARRIVAL, WAREHOUSE, TRANSPORT ose SITE)',
  })
  location: DamageLocation;

  @IsString()
  @IsNotEmpty({ message: 'Përshkruani çka është dëmtuar' })
  @MaxLength(1000, {
    message: 'Përshkrimi mund të ketë deri në 1000 shkronja',
  })
  description: string;

  @Transform(optionalNumber)
  @IsOptional()
  @IsInt({ message: 'Projekti nuk është i vlefshëm' })
  projectId?: number;

  @Transform(optionalNumber)
  @IsOptional()
  @IsInt({ message: 'Dërgesa nuk është e vlefshme' })
  shipmentId?: number;
}

export const DAMAGE_DECISIONS = [
  DamageStatus.REPAIRED,
  DamageStatus.RETURNED,
  DamageStatus.WRITTEN_OFF,
] as const;
export type DamageDecision = (typeof DAMAGE_DECISIONS)[number];

// POST /stock/damage/:id/decide
export class DecideDamageReportDto {
  @IsIn(DAMAGE_DECISIONS, {
    message: 'Vendimi duhet të jetë REPAIRED, RETURNED ose WRITTEN_OFF',
  })
  decision: DamageDecision;

  // Required for RETURNED and WRITTEN_OFF (checked in the service).
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Shënimi mund të ketë deri në 1000 shkronja' })
  note?: string;
}
