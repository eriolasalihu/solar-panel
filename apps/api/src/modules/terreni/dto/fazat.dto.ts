import {
  TerreniChangeKind,
  TerreniNeedKind,
  TerreniNeedState,
} from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import type {
  ChangeRequestInput,
  CustomPhaseInput,
  DecideInput,
  FazaPatchInput,
  NeedCreateInput,
  NeedPatchInput,
  NeedSourceType,
  OrderInput,
  PlanStartInput,
  QuickAssignInput,
} from '../terreni-fazat.service';
import type { WorkKind } from '../shared/terreni-fazat';

// Request bodies of Fazat dhe përgjegjësit (/terreni/.../fazat).

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MESSAGE = 'Data duhet të jetë në formatin yyyy-MM-dd';
// The template's codes (P3, F12) and the owner's own phases (X45-1).
const PHASE_CODE = /^([PF]\d{1,2}|X\d+-\d+)$/;

const trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

export class FazaPatchDto implements FazaPatchInput {
  @IsOptional()
  @IsInt()
  responsibleUserId?: number | null;

  @IsOptional()
  @IsInt()
  helperUserId?: number | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  planStart?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  planEnd?: string | null;

  @IsOptional()
  @IsBoolean()
  moveLater?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  @trim()
  title?: string | null;

  @IsOptional()
  @IsBoolean()
  applicable?: boolean;
}

export class CustomPhaseDto implements CustomPhaseInput {
  @IsString()
  @IsNotEmpty({ message: 'Shkruaj emrin e fazës.' })
  @MaxLength(120)
  @trim()
  title: string;

  @IsIn(['para', 'terren'], { message: 'Pjesa nuk njihet.' })
  section: 'para' | 'terren';

  @IsOptional()
  @Matches(PHASE_CODE, { message: 'Faza nuk njihet.' })
  afterCode?: string | null;

  @IsOptional()
  @IsInt()
  responsibleUserId?: number | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  planStart?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  planEnd?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  @trim()
  result?: string | null;
}

export class OrderDto implements OrderInput {
  @IsArray()
  @ArrayMaxSize(200)
  @Matches(PHASE_CODE, { each: true, message: 'Faza nuk njihet.' })
  codes: string[];
}

export class NeedCreateDto implements NeedCreateInput {
  @IsEnum(TerreniNeedKind, { message: 'Lloji i nevojës nuk njihet.' })
  kind: TerreniNeedKind;

  @trim()
  @IsString()
  @IsNotEmpty({ message: 'Shkruaj çka duhet.' })
  @MaxLength(300)
  text: string;

  @IsOptional()
  @IsInt()
  providerUserId?: number | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  dueDate?: string | null;

  @IsOptional()
  @Matches(PHASE_CODE, { message: 'Faza nuk njihet.' })
  sourcePhaseCode?: string | null;
}

export class NeedPatchDto implements NeedPatchInput {
  @IsOptional()
  @trim()
  @IsString()
  @IsNotEmpty({ message: 'Shkruaj çka duhet.' })
  @MaxLength(300)
  text?: string;

  @IsOptional()
  @IsInt()
  providerUserId?: number | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  dueDate?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  expectedDate?: string | null;

  @IsOptional()
  @IsEnum(TerreniNeedState, { message: 'Gjendja nuk njihet.' })
  state?: TerreniNeedState;

  @IsOptional()
  @IsIn(['transport', 'customs', 'file'], { message: 'Lidhja nuk njihet.' })
  sourceType?: NeedSourceType | null;

  @IsOptional()
  @IsInt()
  sourceId?: number | null;
}

export class PlanStartDto implements PlanStartInput {
  @Matches(DAY, { message: DAY_MESSAGE })
  startDate: string;
}

export class QuickAssignDto implements QuickAssignInput {
  @IsIn(['projektim', 'terren', 'elektrike', 'logjistike'], {
    message: 'Lloji i punës nuk njihet.',
  })
  workKind: WorkKind;

  @IsInt()
  userId: number;
}

export class ChangeRequestDto implements ChangeRequestInput {
  @IsEnum(TerreniChangeKind, { message: 'Lloji i kërkesës nuk njihet.' })
  kind: TerreniChangeKind;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  newEnd?: string | null;

  @IsOptional()
  @IsInt()
  newUserId?: number | null;

  @trim()
  @IsString()
  @IsNotEmpty({ message: 'Shkruaj arsyen.' })
  @MaxLength(1000)
  reason: string;
}

export class DecideDto implements DecideInput {
  @IsBoolean()
  approve: boolean;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(1000)
  comment?: string | null;
}
