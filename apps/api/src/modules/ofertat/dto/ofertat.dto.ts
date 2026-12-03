import { Type } from 'class-transformer';
import {
  Allow,
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  CostRequirement,
  GuardEffect,
  GuardScope,
  OfferBasis,
  OfferCostSource,
  OfferProjectType,
  OfferApprovalDecision,
  OfferClientAnswerKind,
  OfferRefusalReason,
} from '@prisma/client';

// Request bodies of /ofertat (phase 1: limits, catalogue, recipes). The
// services check the meaning (ranges, who may change what); these only
// check the shape, so the global pipe's whitelist lets them through.

const REASON = { message: 'Shkruaj arsyen e ndryshimit.' };

export class RuleChangeDto {
  @IsString()
  @MaxLength(40)
  key: string;

  @IsEnum(GuardScope)
  scope: GuardScope;

  /** "nga"; a decimal as text, null = no limit. */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  min?: string | null;

  /** "deri"; a decimal as text, null = no limit. */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  max?: string | null;

  @IsOptional()
  @IsEnum(GuardEffect)
  effect?: GuardEffect | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class SaveLimitsDto {
  @IsString()
  @MinLength(3, REASON)
  @MaxLength(500)
  reason: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => RuleChangeDto)
  rules?: RuleChangeDto[];

  /** Setting field → new value (checked per field by the service). */
  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}

export class CostGroupDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  key?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  label: string;

  @IsEnum(CostRequirement)
  requiredKulm: CostRequirement;

  @IsEnum(CostRequirement)
  requiredToke: CostRequirement;

  @IsOptional()
  @IsIn(['pajisjet', 'konstruksioni', 'punet'])
  bucket?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  financaCategoryKey?: string | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class SaveCostGroupsDto {
  @IsString()
  @MinLength(3, REASON)
  @MaxLength(500)
  reason: string;

  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => CostGroupDto)
  groups: CostGroupDto[];
}

export class MountRowDto {
  @IsString()
  @MaxLength(40)
  mountType: string;

  @IsString()
  @MaxLength(40)
  roofType: string;

  @IsBoolean()
  allowed: boolean;
}

export class SaveMountMatrixDto {
  @IsString()
  @MinLength(3, REASON)
  @MaxLength(500)
  reason: string;

  @IsArray()
  @ArrayMaxSize(400)
  @ValidateNested({ each: true })
  @Type(() => MountRowDto)
  rows: MountRowDto[];
}

/**
 * Datasheet values; each a number or decimal text, null clears it. Pmax,
 * Voc and the max DC voltage are written on the Stoku product.
 */
export class SaveSpecDto {
  @Allow() pmaxW?: string | number | null;
  @Allow() vocV?: string | number | null;
  @Allow() vmpV?: string | number | null;
  @Allow() iscA?: string | number | null;
  @Allow() impA?: string | number | null;
  @Allow() betaVocPctC?: string | number | null;
  @Allow() gammaPmaxPctC?: string | number | null;
  @Allow() bifacial?: boolean | null;
  @Allow() pacKw?: string | number | null;
  @Allow() vdcMaxV?: string | number | null;
  @Allow() mpptMinV?: string | number | null;
  @Allow() mpptMaxV?: string | number | null;
  @Allow() mpptCount?: string | number | null;
  @Allow() inputsPerMppt?: string | number | null;
  @Allow() imaxPerMpptA?: string | number | null;
}

export class AddCostDto {
  @IsOptional()
  @IsInt()
  productId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  serviceKey?: string | null;

  /** The service's name (a row without a product). */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string | null;

  /** Euro, as text ("1.234,50" or "1234.5"). */
  @IsString()
  @MaxLength(20)
  unitCost: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  unit?: string;

  @IsEnum(OfferCostSource)
  source: OfferCostSource;

  /** YYYY-MM-DD */
  @IsString()
  @MaxLength(10)
  costDate: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string | null;
}

export class RecipeLineDto {
  @IsString()
  @MaxLength(40)
  costGroupKey: string;

  @IsString()
  @MaxLength(120)
  label: string;

  @IsOptional()
  @IsInt()
  productId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  serviceKey?: string | null;

  @IsEnum(OfferBasis)
  basis: OfferBasis;

  /** A decimal as text ("2", "0.5"). */
  @IsString()
  @MaxLength(20)
  factor: string;

  @IsString()
  @MaxLength(20)
  unit: string;

  @IsOptional()
  @IsInt()
  leadTimeWeeks?: number | null;
}

export class RecipeDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @IsEnum(OfferProjectType)
  projectType: OfferProjectType;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  roofType?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  mountType?: string | null;

  /** The reserve for risks, in % ("3"). */
  @IsString()
  @MaxLength(10)
  reservePct: string;

  @IsArray()
  @ArrayMaxSize(80)
  @ValidateNested({ each: true })
  @Type(() => RecipeLineDto)
  lines: RecipeLineDto[];
}

// ---------- Phase 2: the offer ----------

export const START_KINDS = ['PROJECT', 'SIMILAR', 'ZERO'] as const;

/** "Hap ofertën" (8.2). */
export class CreateOfferDto {
  @IsIn(START_KINDS)
  start: (typeof START_KINDS)[number];

  @IsOptional()
  @IsInt()
  projectId?: number;

  @IsOptional()
  @IsInt()
  similarOfferId?: number;

  @IsOptional()
  @IsEnum(OfferProjectType)
  projectType?: OfferProjectType;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  roofType?: string | null;

  @IsOptional()
  @IsInt()
  panelCount?: number;
}

/** An autosave of the working page: the whole draft of the version. */
export class SaveOfferDto {
  @IsInt()
  versionId: number;

  /** The OfferDraft (shared/ofertat-offer.ts); the service checks it. */
  @IsObject()
  @Allow()
  draft: Record<string, unknown>;

  /** The version's updatedAt the page last loaded or saved (two tabs). */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  baseUpdatedAt?: string;
}

/** "Dërgo për miratim" (8.6). */
export class SendOfferDto {
  @IsInt()
  versionId: number;

  @IsString()
  @MaxLength(2000)
  reason: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  clientExpectsBy?: string | null;

  @IsOptional()
  @IsBoolean()
  acceptCondition?: boolean;
}

/** The owner's decision (8.7). */
export class DecideOfferDto {
  @IsInt()
  versionId: number;

  @IsEnum(OfferApprovalDecision)
  decision: OfferApprovalDecision;

  @IsString()
  @MaxLength(2000)
  reason: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  condition?: string | null;
}

/** "Krijo ofertën PDF" and "Version i ri": the version the page shows. */
export class OfferVersionDto {
  @IsInt()
  versionId: number;
}

/** "Dërgo klientit": to whom and when (8.9). */
export class MarkSentDto {
  @IsString()
  @MaxLength(300)
  sentTo: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  sentOn?: string | null;
}

/** "Shëno të pranuar" / "Shëno të refuzuar" (7.6). */
export class ClientAnswerDto {
  @IsEnum(OfferClientAnswerKind)
  answer: OfferClientAnswerKind;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  answeredOn?: string | null;

  @IsOptional()
  @IsEnum(OfferRefusalReason)
  refusalReason?: OfferRefusalReason | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;

  /** An offer without a project is linked to one when it is accepted. */
  @IsOptional()
  @IsInt()
  projectId?: number | null;
}

/** Cancel with a note (A-14). */
export class CancelOfferDto {
  @IsString()
  @MaxLength(1000)
  note: string;
}

/** "Ngarko raportin statik" and the other offer documents. */
export class OfferDocumentDto {
  @IsIn(['STATICS_REPORT', 'GRID_CONSENT', 'SOIL_STUDY', 'OTHER'])
  kind: 'STATICS_REPORT' | 'GRID_CONSENT' | 'SOIL_STUDY' | 'OTHER';
}
