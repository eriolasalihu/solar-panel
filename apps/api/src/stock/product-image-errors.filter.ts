import { Catch, HttpException } from '@nestjs/common';
import { UploadErrorsFilter } from '../projects/upload-errors.filter';

// Multer's English errors for the product photo upload (one file, 10 MB).
@Catch(HttpException)
export class ProductImageErrorsFilter extends UploadErrorsFilter {
  protected readonly messages: Record<string, string> = {
    'File too large': 'Fotoja është më e madhe se 10 MB',
    'Too many files': 'Ngarkoni vetëm një foto',
    'Unexpected field': 'Dërgoni një foto në fushën «image»',
    'Too many fields': 'Shumë fusha në formular',
    'Field value too long': 'Teksti është shumë i gjatë',
  };
}
