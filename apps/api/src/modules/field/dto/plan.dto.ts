import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';
import { DAY, DAY_MESSAGE } from '../../stock/stock.utils';

export class LayoutBlockDto {
  @IsString()
  @IsNotEmpty({ message: 'Emri i bllokut mungon' })
  @MaxLength(20)
  name: string;

  @IsInt()
  @Min(1, { message: 'Blloku duhet të ketë të paktën 1 rresht' })
  @Max(1000)
  rows: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  tablesPerRow?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  postsPerTable?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5000)
  panelsPerRow?: number | null;
}

export class LayoutDto {
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => LayoutBlockDto)
  blocks: LayoutBlockDto[];
}

// POST /field/projects/:projectId/plan (create or update; send what changes)
export class SavePlanDto {
  @IsOptional()
  @IsInt()
  contractorId?: number | null;

  @IsOptionalNotNull()
  @ValidateNested()
  @Type(() => LayoutDto)
  layout?: LayoutDto;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  siteLat?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  siteLng?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(20)
  panelLengthM?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(90)
  tiltDeg?: number | null;

  // The field workers assigned to this project (replaces the list).
  @IsOptionalNotNull()
  @IsArray()
  @ArrayMaxSize(50)
  @IsInt({ each: true })
  workerIds?: number[];
}

// PATCH /field/projects/:projectId/phases/:phase
export class UpdatePhaseDto {
  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  plannedStart?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  plannedEnd?: string | null;

  // Target for the progress unit; null = back to the layout's number.
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1_000_000_000)
  total?: number | null;

  // "Fillo fazën" (also reopens a DONE phase).
  @IsOptionalNotNull()
  @IsIn(['IN_PROGRESS'], { message: 'status mund të jetë vetëm IN_PROGRESS' })
  status?: 'IN_PROGRESS';

  // "Shëno fazën të kryer"
  @IsOptionalNotNull()
  @IsIn([true], { message: 'done mund të jetë vetëm true' })
  done?: true;

  // Done with open sub-phases (needs reason). Checks can't be skipped.
  @IsOptionalNotNull()
  @IsBoolean()
  force?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string | null;

  // Required with done: true (from the app's confirmation dialog).
  @IsOptional()
  @IsBoolean()
  confirm?: boolean;
}

// PATCH …/subphases/:code and …/checks/:phase/:index
export class TickDto {
  @IsBoolean()
  done: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;
}

// POST /field/projects/:projectId/start
export class StartPlanDto {
  @IsBoolean()
  closeDone: boolean;
}
