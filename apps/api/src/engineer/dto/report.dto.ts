import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

// POST /engineer/projects/:id/reports (multipart): the text fields; photos
// and the voice message come through multer. Multipart sends strings only,
// so voiceSeconds is checked as digits and read by the service.
export class CreateFieldReportDto {
  @IsOptional()
  @IsString()
  @MaxLength(5000, { message: 'Shënimi mund të ketë deri në 5000 shkronja' })
  note?: string;

  @IsOptional()
  @Matches(/^\d{1,5}$/, {
    message: 'Kohëzgjatja e mesazhit duhet të jetë numër i plotë sekondash',
  })
  voiceSeconds?: string;
}
