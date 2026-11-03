import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

// POST /field/reports/:id/approve
export class ApproveReportDto {
  // Turn the report's material lines into stock requests to Besi.
  @IsOptional()
  @IsBoolean()
  createStockRequests?: boolean;
}

// POST /field/reports/:id/return ("Kthe me shënim")
export class ReturnReportDto {
  @IsString({ message: 'Shkruani shënimin për ekipin.' })
  @IsNotEmpty({ message: 'Shkruani shënimin për ekipin.' })
  @MaxLength(1000)
  note: string;
}

// POST /field/reports/:id/reopen (staff): an APPROVED report back to RETURNED.
// The required reason is also the confirmation.
export class ReopenReportDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Shkruani arsyen e rihapjes.' })
  @IsNotEmpty({ message: 'Shkruani arsyen e rihapjes.' })
  @MaxLength(1000, {
    message: 'Arsyeja mund të ketë deri në 1000 shkronja.',
  })
  reason: string;
}
