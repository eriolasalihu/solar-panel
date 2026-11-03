import { ProjectStage } from '@prisma/client';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';
import { DAY, DAY_MESSAGE } from '../../stock/stock.utils';

// POST /projects/:id/stage
export class ChangeStageDto {
  @IsEnum(ProjectStage)
  stage: ProjectStage;

  // Deadline of the new stage. Left out = no deadline.
  @IsOptional()
  @Matches(DAY, { message: DAY_MESSAGE })
  @IsDateString({ strict: true })
  stageDueAt?: string | null;

  // Move forward although the current checklist isn't complete (needs reason).
  @IsOptionalNotNull()
  @IsBoolean()
  force?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string | null;
}
