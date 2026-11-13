import { Catch, HttpException } from '@nestjs/common';
import { UploadErrorsFilter } from './upload-errors.filter';

// Multer's English errors for a Terreni report photo, in Albanian
// (PUT /terreni/reports/:id/photos/:clientPhotoId: one "photo" of 10 MB).
@Catch(HttpException)
export class TerreniUploadErrorsFilter extends UploadErrorsFilter {
  protected readonly messages: Record<string, string> = {
    'File too large': 'Fotoja duhet të jetë deri në 10 MB',
    'Too many files': 'Dërgoni një foto për çdo kërkesë',
    'Unexpected field': 'Skedar i papritur: fusha duhet të quhet "photo"',
    'Too many fields': 'Shumë fusha në formular',
    'Field value too long': 'Teksti është shumë i gjatë',
  };
}
