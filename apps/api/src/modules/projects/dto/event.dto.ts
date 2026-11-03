import { ProjectEventKind, ProjectEventStatus } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';
import { DAY, DAY_MESSAGE } from '../../stock/stock.utils';

export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const TIME_MESSAGE = 'Ora duhet të jetë në formatin HH:mm';

// POST /projects/:id/events: a visit, the installation, a call…
export class CreateProjectEventDto {
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  date: string;

  @IsOptional()
  @Matches(TIME, { message: TIME_MESSAGE })
  time?: string | null;

  @IsString()
  @IsNotEmpty({ message: 'Shkruani titullin' })
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string | null;

  // Default OTHER.
  @IsOptionalNotNull()
  @IsEnum(ProjectEventKind)
  kind?: ProjectEventKind;
}

// PATCH /projects/events/:eventId
export class UpdateProjectEventDto {
  @IsOptionalNotNull()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  date?: string;

  @IsOptional()
  @Matches(TIME, { message: TIME_MESSAGE })
  time?: string | null;

  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty({ message: 'Shkruani titullin' })
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string | null;

  @IsOptionalNotNull()
  @IsEnum(ProjectEventKind)
  kind?: ProjectEventKind;

  @IsOptionalNotNull()
  @IsEnum(ProjectEventStatus)
  status?: ProjectEventStatus;
}
