import { ProjectFileKind } from '@prisma/client';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

// Multipart text fields; the files themselves come through multer.

// POST /projects/:id/reports (text + photos[])
export class CreateProjectReportDto {
  @IsString()
  @IsNotEmpty({ message: 'Shkruani tekstin e raportit' })
  @MaxLength(5000, { message: 'Raporti mund të ketë deri në 5000 shkronja' })
  text: string;
}

// POST /projects/:id/files (file + kind + category)
export class UploadProjectFileDto {
  @IsEnum(ProjectFileKind)
  kind: ProjectFileKind;

  // e.g. "Oferta", "Kontrata", "Aplikimi në KEDS"
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;
}
