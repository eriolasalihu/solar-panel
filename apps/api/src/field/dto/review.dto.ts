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
