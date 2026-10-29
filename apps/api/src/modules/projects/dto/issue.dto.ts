import { IssueStatus } from '@prisma/client';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

// POST /projects/:id/issues
export class CreateProjectIssueDto {
  @IsString()
  @IsNotEmpty({ message: 'Shkruani problemin' })
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  detail?: string | null;
}

// PATCH /projects/issues/:issueId. RESOLVED needs a resolution.
export class UpdateProjectIssueDto {
  @IsOptionalNotNull()
  @IsString()
  @IsNotEmpty({ message: 'Shkruani problemin' })
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  detail?: string | null;

  @IsOptionalNotNull()
  @IsEnum(IssueStatus)
  status?: IssueStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  resolution?: string | null;
}
