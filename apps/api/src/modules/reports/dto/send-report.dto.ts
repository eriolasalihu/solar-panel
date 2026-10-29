import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
} from 'class-validator';
import { IsOptionalNotNull } from '../../../common/validators';

// POST /reports/weekly/send
export class SendReportDto {
  // Any day in the week to report on; default: this week.
  @IsOptionalNotNull()
  @IsDateString()
  date?: string;

  // Employees to send it to (they need an email address).
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayMinSize(1, {
    message: 'Zgjidhni të paktën një person për t’ia dërguar raportin',
  })
  @IsInt({ each: true })
  employeeIds: number[];
}
