import { ProjectEventKind } from '@prisma/client';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';
import { TIME } from '../../projects/dto/event.dto';
import { DAY, DAY_MESSAGE } from '../../stock/stock.utils';

/** A ProjectEventKind, or the agenda's own "WORK" (stored as OTHER). */
export const AGENDA_EVENT_KINDS = [...Object.values(ProjectEventKind), 'WORK'];

// POST /engineer/agenda: something on a day of a project (a ProjectEvent).
export class CreateAgendaItemDto {
  @IsInt({ message: 'Zgjidhni projektin' })
  projectId: number;

  // Default: today.
  @IsOptionalNotNull()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  date?: string;

  // "HH:mm"; empty = no time.
  @IsOptional()
  @ValidateIf((_, value) => value !== '')
  @Matches(TIME, { message: 'Ora duhet të jetë në formatin HH:mm' })
  time?: string | null;

  @IsString()
  @IsNotEmpty({ message: 'Shkruani titullin' })
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  detail?: string | null;

  // Default OTHER (shown as WORK).
  @IsOptionalNotNull()
  @IsIn(AGENDA_EVENT_KINDS, {
    message: `kind duhet të jetë një nga: ${AGENDA_EVENT_KINDS.join(', ')}`,
  })
  kind?: ProjectEventKind | 'WORK';
}
