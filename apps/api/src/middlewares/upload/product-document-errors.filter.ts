import { Catch, HttpException } from '@nestjs/common';
import { UploadErrorsFilter } from './upload-errors.filter';

// Multer's English errors for a product document (one file, 20 MB).
@Catch(HttpException)
export class ProductDocumentErrorsFilter extends UploadErrorsFilter {
  protected readonly messages: Record<string, string> = {
    'File too large': 'Dokumenti është më i madh se 20 MB',
    'Too many files': 'Ngarkoni vetëm një dokument',
    'Unexpected field': 'Dërgoni dokumentin në fushën «file»',
    'Too many fields': 'Shumë fusha në formular',
    'Field value too long': 'Teksti është shumë i gjatë',
  };
}
