import { MountType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import type {
  CheckInput,
  DecideCheckInput,
  InstantiateInput,
  MembersInput,
  MountTypeInput,
  OpenProblemInput,
  PhasePatchInput,
  PhaseStatusInput,
  PhaseStatusTarget,
  PlanInput,
  ResolveProblemInput,
  ReviewDecision,
  ReviewInput,
  SetBlocksInput,
  SetOptionInput,
  SetQuantitiesInput,
  StepDoneInput,
  StepTitleInput,
  SubmitReportInput,
  MemberRoleCode,
  PermitStepInput,
  RoofInput,
} from '../shared/terreni-types';
import type { PermitStatus } from '../shared/terreni-kulm';

// The request bodies of /terreni (docs/terreni-toke/api.md). Each class
// implements the shared input type, so the web's payloads and these
// validators cannot drift apart. Messages are what the user reads.

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MESSAGE = 'Data duhet të jetë në formatin yyyy-MM-dd';
/** "P1" … "F12" */
const PHASE_CODE = /^[PF]\d{1,2}$/;
/** "F3.1"; "F1.H3" is a proposed step of a roof checklist guide. */
const STEP_CODE = /^[PF]\d{1,2}\.H?\d{1,2}$/;
/** A unit as the form names it: "INV-07", "A3", "INV1-S03", "3". */
const UNIT_LABEL = /^[A-Za-z0-9][A-Za-z0-9-]{0,23}$/;
/** Roof projects: a field ("A") and a string ("INV1-S03"). */
const FIELD_LABEL = /^[A-Z]{1,3}$/;
const STRING_NAME = /^INV\d{1,3}-S\d{2,3}$/;
/** "A", "B" … "AB" (block ids), "A7" (table labels) */
const BLOCK_ID = /^[A-Z]{1,3}$/;
const TABLE_LABEL = /^[A-Z]{1,3}\d{1,3}$/;

const trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

// ---------- Blueprint ----------

export class BlockDto {
  @Matches(BLOCK_ID, { message: 'Blloku duhet të jetë një shkronjë, p.sh. A' })
  id: string;

  @IsInt({ message: 'Numri i tabelave duhet të jetë numër i plotë' })
  @Min(0)
  @Max(1000)
  tables: number;
}

/** The roof configuration of "Fillo fazat e punës" (roof projects). */
export class RoofInputDto implements RoofInput {
  @IsArray({ message: 'Shkruani stringjet për çdo fushë.' })
  @ArrayMinSize(1, { message: 'Projekti duhet të ketë të paktën një fushë.' })
  @ArrayMaxSize(26, { message: 'Më së shumti 26 fusha.' })
  @IsInt({
    each: true,
    message: 'Stringjet për fushë duhet të jenë numër i plotë.',
  })
  @Min(1, {
    each: true,
    message: 'Çdo fushë duhet të ketë të paktën një string.',
  })
  @Max(500, { each: true })
  stringsPerField: number[];

  @IsInt({ message: 'Numri i inverterëve duhet të jetë numër i plotë.' })
  @Min(1, { message: 'Projekti duhet të ketë të paktën një inverter.' })
  @Max(200)
  inverters: number;

  @IsInt({ message: 'Panelet për string duhet të jenë numër i plotë.' })
  @Min(1, { message: 'Një string duhet të ketë të paktën një panel.' })
  @Max(100)
  panelsPerString: number;
}

export class PermitStepDto implements PermitStepInput {
  @IsIn(['planifikuar', 'ne_proces', 'kryer'], {
    message: 'Statusi duhet të jetë planifikuar, ne_proces ose kryer',
  })
  status: PermitStatus;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  doneDate?: string | null;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(1000)
  note?: string | null;
}

export class InstantiateBlueprintDto implements InstantiateInput {
  @IsOptional()
  @ValidateNested()
  @Type(() => RoofInputDto)
  roof?: RoofInputDto | null;
  @IsOptional()
  @IsObject({ message: 'Sasitë duhet të jenë objekt {çelës: numër}' })
  quantities?: Record<string, number>;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(500)
  quantitiesNote?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => BlockDto)
  blocks?: BlockDto[];

  @IsOptional()
  @IsObject()
  options?: Record<string, boolean>;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  workdays?: number[];

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  fieldStart?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  plannedEnd?: string | null;
}

export class SetOptionDto implements SetOptionInput {
  @IsBoolean({ message: 'Vlera duhet të jetë true ose false' })
  value: boolean;
}

export class SetQuantitiesDto implements SetQuantitiesInput {
  @IsObject({ message: 'Sasitë duhet të jenë objekt {çelës: numër}' })
  quantities: Record<string, number>;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class SetBlocksDto implements SetBlocksInput {
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => BlockDto)
  blocks: BlockDto[];
}

export class PhasePlanDto {
  @Matches(PHASE_CODE, { message: 'Kodi i fazës nuk është i vlefshëm' })
  code: string;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  planStart: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  planEnd: string | null;
}

export class PlanDto implements PlanInput {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  workdays?: number[];

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  fieldStart?: string | null;

  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  plannedEnd?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(19)
  @ValidateNested({ each: true })
  @Type(() => PhasePlanDto)
  phases?: PhasePlanDto[];
}

export class MountTypeDto implements MountTypeInput {
  @IsEnum(MountType, {
    message: 'Lloji i montimit duhet të jetë TOKE, KULM, FABRIKE ose SHTEPI',
  })
  mountType: MountType;
}

// ---------- Phases, steps, checks ----------

export class PhaseStatusDto implements PhaseStatusInput {
  @IsIn(['KRYER', 'PLANIFIKUAR', 'NE_PUNE'], {
    message: 'Statusi duhet të jetë KRYER, PLANIFIKUAR ose NE_PUNE',
  })
  status: PhaseStatusTarget;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(1000, { message: 'Arsyeja mund të ketë deri në 1000 shkronja.' })
  reason?: string | null;
}

export class PhasePatchDto implements PhasePatchInput {
  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(200)
  responsibleText?: string | null;

  @IsOptional()
  @IsInt()
  responsibleUserId?: number | null;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class StepDoneDto implements StepDoneInput {
  @IsBoolean()
  isDone: boolean;
}

export class StepTitleDto implements StepTitleInput {
  @trim()
  @IsString({ message: 'Shkruani emrin e nënfazës.' })
  @IsNotEmpty({ message: 'Shkruani emrin e nënfazës.' })
  @MaxLength(200)
  title: string;
}

export class CheckDto implements CheckInput {
  @IsBoolean()
  isDone: boolean;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(1000)
  note?: string | null;
}

export class DecideCheckDto implements DecideCheckInput {
  @IsIn(['MIRATUAR', 'FSHIRE'], {
    message: 'Vendimi duhet të jetë MIRATUAR ose FSHIRE',
  })
  status: 'MIRATUAR' | 'FSHIRE';
}

// ---------- Problems, members ----------

export class OpenProblemDto implements OpenProblemInput {
  @IsOptional()
  @Matches(PHASE_CODE, { message: 'Kodi i fazës nuk është i vlefshëm' })
  phaseCode?: string | null;

  @trim()
  @IsString({ message: 'Shkruani problemin.' })
  @IsNotEmpty({ message: 'Shkruani problemin.' })
  @MaxLength(2000)
  text: string;
}

export class ResolveProblemDto implements ResolveProblemInput {
  @trim()
  @IsString({ message: 'Shkruani si u zgjidh problemi.' })
  @IsNotEmpty({ message: 'Shkruani si u zgjidh problemi.' })
  @MaxLength(2000)
  resolution: string;
}

export class MemberDto {
  @IsInt()
  userId: number;

  @IsIn(['RAPORTUES', 'MBIKEQYRES', 'INXHINIER'], {
    message: 'Roli duhet të jetë RAPORTUES, MBIKEQYRES ose INXHINIER',
  })
  role: MemberRoleCode;
}

export class MembersDto implements MembersInput {
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => MemberDto)
  members: MemberDto[];
}

// ---------- Reports ----------

export class ReportLineDto {
  // null = a quantity on the phase itself (non-sequential unit phases).
  @ValidateIf((o: ReportLineDto) => o.stepCode !== null)
  @Matches(STEP_CODE, { message: 'Kodi i nënfazës nuk është i vlefshëm' })
  stepCode: string | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Sasia duhet të jetë numër' })
  @Min(0, { message: 'Sasia nuk mund të jetë negative' })
  @Max(1_000_000)
  qtyDelta: number = 0;

  @IsOptional()
  @IsBoolean()
  checkDone: boolean = false;

  @IsOptional()
  @Matches(TABLE_LABEL, { message: 'Tabela shënohet si A7' })
  tableLabel?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  segmentIndex?: number | null;

  @IsOptional()
  @Matches(FIELD_LABEL, { message: 'Fusha shënohet me shkronjë, p.sh. A' })
  fieldLabel?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @Matches(STRING_NAME, { each: true, message: 'Stringu shënohet si INV1-S03' })
  stringLabels?: string[] | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @Matches(STRING_NAME, { each: true, message: 'Stringu shënohet si INV1-S03' })
  vocLabels?: string[] | null;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(1000)
  overrideReason?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @Matches(UNIT_LABEL, { each: true, message: 'Njësia nuk është e vlefshme' })
  unitLabels?: string[] | null;
}

export class ReportPhotoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  clientPhotoId: string;

  @IsOptional()
  @IsISO8601()
  takenAt?: string | null;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(300)
  caption?: string | null;

  @IsOptional()
  @Matches(STEP_CODE, { message: 'Kodi i nënfazës nuk është i vlefshëm' })
  stepCode?: string | null;

  @IsOptional()
  @Matches(UNIT_LABEL, { message: 'Njësia nuk është e vlefshme' })
  unitLabel?: string | null;
}

export class ReportDeviceDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  deviceId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  app?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  platform?: string;
}

export class SubmitReportDto implements SubmitReportInput {
  @IsUUID(undefined, {
    message: 'Raporti duhet të ketë një id UUID nga pajisja',
  })
  id: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  clientId: string;

  @Matches(PHASE_CODE, { message: 'Kodi i fazës nuk është i vlefshëm' })
  phaseCode: string;

  @Matches(DAY, { message: DAY_MESSAGE })
  reportDate: string;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(2000)
  note?: string | null;

  @IsOptional()
  @IsBoolean()
  hasProblem?: boolean;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(2000)
  problemText?: string | null;

  @IsOptional()
  @IsUUID()
  supersedesReportId?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => ReportDeviceDto)
  device?: ReportDeviceDto | null;

  @IsArray({ message: 'Raporti duhet të ketë rreshtat e sasive' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ReportLineDto)
  lines: ReportLineDto[];

  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ReportPhotoDto)
  photos: ReportPhotoDto[];

  // Raporti v2 (read only with the flag on).
  @IsOptional()
  @IsInt({ message: 'Numri i punëtorëve duhet të jetë numër i plotë' })
  @Min(0)
  @Max(200)
  crewCount?: number | null;

  @IsOptional()
  @IsIn(['none', 'note', 'blocking'], {
    message: 'Niveli i problemit nuk është i vlefshëm',
  })
  problemLevel?: 'none' | 'note' | 'blocking';

  @IsOptional()
  @IsBoolean()
  isNoWork?: boolean;

  @IsOptional()
  @IsIn(['shi', 'material', 'ekipi', 'vendim', 'tjeter'], {
    message: 'Arsyeja e ditës pa punë nuk është e vlefshme',
  })
  noWorkReason?: 'shi' | 'material' | 'ekipi' | 'vendim' | 'tjeter' | null;
}

/** Multipart text fields next to the "photo" file. */
export class PhotoMetaDto {
  @IsOptional()
  @IsISO8601()
  takenAt?: string;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(300)
  caption?: string;
}

export class OverrideDto {
  @IsInt()
  lineId: number;

  @trim()
  @IsString({ message: 'Shkruani arsyen e kapërcimit.' })
  @IsNotEmpty({ message: 'Shkruani arsyen e kapërcimit.' })
  @MaxLength(1000)
  reason: string;
}

export class LineCorrectionDto {
  @IsInt()
  lineId: number;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Sasia e pranuar duhet të jetë numër.' },
  )
  @Min(0, { message: 'Sasia e pranuar nuk mund të jetë nën zero.' })
  qtyAccepted: number;

  @trim()
  @IsString({ message: 'Shkruani arsyen e korrigjimit.' })
  @IsNotEmpty({ message: 'Shkruani arsyen e korrigjimit.' })
  @MaxLength(1000)
  reason: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  units?: string[];
}

export class ReviewDto implements ReviewInput {
  @IsIn(['APPROVED', 'REJECTED'], {
    message: 'Vendimi duhet të jetë APPROVED ose REJECTED',
  })
  decision: ReviewDecision;

  @IsOptional()
  @trim()
  @IsString()
  @MaxLength(1000)
  note?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OverrideDto)
  overrides?: OverrideDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => LineCorrectionDto)
  corrections?: LineCorrectionDto[];
}
