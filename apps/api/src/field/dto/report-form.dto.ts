import { FieldPhaseKey } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { DAY, DAY_MESSAGE } from '../../stock/stock.utils';

// Multipart text: a blank field ("") means "not sent".
const optionalNumber = ({ value }: { value: unknown }) =>
  value === '' || value === null || value === undefined
    ? undefined
    : Number(value);
const optionalText = ({ value }: { value: unknown }) =>
  value === null || value === undefined ? undefined : value;
const optionalBoolean = ({ value }: { value: unknown }) =>
  value === '' || value === undefined || value === null
    ? undefined
    : value === true || value === 'true'
      ? true
      : value === false || value === 'false'
        ? false
        : value;

const TEXT_MAX = 4000;
const JSON_MAX = 50_000;

// The text part of the daily report (multipart/form-data). JSON parts
// (zone, values, needLines, photoMeta, problemPhotoMeta, fileMeta,
// removeFileIds) arrive as text and are parsed and checked in the service.
// All optional here; POST requires projectId and phase (checked in the
// service), PATCH may resend them but not change them.
export class ReportFormDto {
  @Transform(optionalNumber)
  @IsOptional()
  @IsInt({ message: 'Projekti nuk është i vlefshëm' })
  projectId?: number;

  @Transform(optionalText)
  @IsOptional()
  @IsEnum(FieldPhaseKey, { message: 'Faza nuk është e vlefshme' })
  phase?: FieldPhaseKey;

  @Transform(optionalText)
  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  date?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  zone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX, { message: 'Teksti është shumë i gjatë' })
  workDone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(JSON_MAX)
  values?: string;

  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX, { message: 'Teksti është shumë i gjatë' })
  problems?: string;

  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX, { message: 'Teksti është shumë i gjatë' })
  needs?: string;

  @IsOptional()
  @IsString()
  @MaxLength(JSON_MAX)
  needLines?: string;

  @IsOptional()
  @IsString()
  @MaxLength(TEXT_MAX, { message: 'Teksti është shumë i gjatë' })
  planTomorrow?: string;

  // [{ takenAt, lat, lng, fieldKey }] in the order of photos[]
  @IsOptional()
  @IsString()
  @MaxLength(JSON_MAX)
  photoMeta?: string;

  // [{ takenAt, lat, lng }] in the order of problemPhotos[]
  @IsOptional()
  @IsString()
  @MaxLength(JSON_MAX)
  problemPhotoMeta?: string;

  // [{ fieldKey }] in the order of files[]
  @IsOptional()
  @IsString()
  @MaxLength(JSON_MAX)
  fileMeta?: string;

  // PATCH: ids of photos/files/voice already on the report to delete.
  @IsOptional()
  @IsString()
  @MaxLength(JSON_MAX)
  removeFileIds?: string;

  @Transform(optionalNumber)
  @IsOptional()
  @IsInt({ message: 'Kohëzgjatja e zërit nuk është e vlefshme' })
  @Min(0)
  @Max(3600)
  voiceSeconds?: number;
}

// POST /field/reports (staff reporting): auto-approved by default, since
// the author is the reviewer ("Raportuar nga Rroni").
export class StaffReportFormDto extends ReportFormDto {
  @Transform(optionalBoolean)
  @IsOptional()
  @IsBoolean({ message: 'autoApprove duhet të jetë true ose false' })
  autoApprove?: boolean;
}
