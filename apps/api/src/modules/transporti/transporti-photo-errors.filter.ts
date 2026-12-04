import { Catch, HttpException } from '@nestjs/common';
import { UploadErrorsFilter } from '../../middlewares/upload/upload-errors.filter';

// Multer's English errors for a trip photo (one at a time, 15 MB).
@Catch(HttpException)
export class TransportiPhotoErrorsFilter extends UploadErrorsFilter {
  protected readonly messages: Record<string, string> = {
    'File too large': 'Fotoja duhet të jetë deri në 15 MB',
    'Too many files': 'Ngarkoni një foto në një herë',
    'Unexpected field': 'Dërgoni foton në fushën «photo»',
    'Too many fields': 'Shumë fusha në formular',
    'Field value too long': 'Teksti është shumë i gjatë',
  };
}
