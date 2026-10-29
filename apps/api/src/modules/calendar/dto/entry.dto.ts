import { CalendarCategory } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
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

const TIME_MESSAGE = 'Ora duhet të jetë në formatin HH:mm';
const CATEGORY_MESSAGE = `Kategoria duhet të jetë një nga: ${Object.values(CalendarCategory).join(', ')}`;

// POST /calendar/entries: something put on the company calendar by hand.
// "endTime only with a time, not before it" is checked in the service, where
// a PATCH can be merged with the stored row.
export class CreateCalendarEntryDto {
  @IsString()
  @IsNotEmpty({ message: 'Shkruani titullin' })
  @MaxLength(200)
  title: string;

  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  date: string;

  // "HH:mm"; empty / null = all day.
  @IsOptional()
  @ValidateIf((_, value) => value !== '')
  @Matches(TIME, { message: TIME_MESSAGE })
  time?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== '')
  @Matches(TIME, { message: TIME_MESSAGE })
  endTime?: string | null;

  // Default MEETING.
  @IsOptionalNotNull()
  @IsEnum(CalendarCategory, { message: CATEGORY_MESSAGE })
  category?: CalendarCategory;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string | null;

  @IsOptional()
  @IsInt({ message: 'Projekti nuk është i vlefshëm' })
  projectId?: number | null;
}

// PATCH /calendar/entries/:id: only what is sent changes; null clears.
export class UpdateCalendarEntryDto {
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty({ message: 'Shkruani titullin' })
  @MaxLength(200)
  title?: string;

  @IsOptionalNotNull()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  date?: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== '')
  @Matches(TIME, { message: TIME_MESSAGE })
  time?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== '')
  @Matches(TIME, { message: TIME_MESSAGE })
  endTime?: string | null;

  @IsOptionalNotNull()
  @IsEnum(CalendarCategory, { message: CATEGORY_MESSAGE })
  category?: CalendarCategory;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string | null;

  @IsOptional()
  @IsInt({ message: 'Projekti nuk është i vlefshëm' })
  projectId?: number | null;
}
