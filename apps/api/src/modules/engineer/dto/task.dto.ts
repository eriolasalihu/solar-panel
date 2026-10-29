import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

const NUMBER = { maxDecimalPlaces: 2 };
const NUMBER_MESSAGE = 'Sasia duhet të jetë numër me deri në 2 decimale';

// PATCH /engineer/projects/:id/tasks/:taskId: tick a line, or record how
// much of measured work ("Kanali", 60 m) is done.
export class UpdateEngineerTaskDto {
  @IsOptionalNotNull()
  @IsBoolean()
  done?: boolean;

  // The amount done so far; needs a target (sent now or set before).
  @IsOptionalNotNull()
  @IsNumber(NUMBER, { message: NUMBER_MESSAGE })
  @Min(0, { message: 'Sasia nuk mund të jetë negative' })
  @Max(99_999_999)
  progress?: number;

  // null = not measured work any more.
  @IsOptional()
  @IsNumber(NUMBER, { message: NUMBER_MESSAGE })
  @Min(0.01, { message: 'Sasia e plotë duhet të jetë më e madhe se 0' })
  @Max(99_999_999)
  target?: number | null;

  // "m", "copë"…
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Shkruani njësinë' })
  @MaxLength(20)
  unit?: string | null;
}
