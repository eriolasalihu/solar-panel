import { Catch, HttpException } from '@nestjs/common';
import { UploadErrorsFilter } from './upload-errors.filter';
import {
  MAX_FIELD_FILES,
  MAX_FIELD_PHOTOS,
  MAX_PROBLEM_PHOTOS,
} from '../../modules/field/field-reports.service';

// Multer's English errors for the daily field report, in Albanian.
@Catch(HttpException)
export class FieldUploadErrorsFilter extends UploadErrorsFilter {
  protected readonly messages: Record<string, string> = {
    'File too large': 'Secili skedar duhet të jetë deri në 20 MB',
    'Too many files': `Shumë skedarë: deri në ${MAX_FIELD_PHOTOS} foto, ${MAX_PROBLEM_PHOTOS} foto problemesh, ${MAX_FIELD_FILES} skedarë dhe 1 mesazh me zë`,
    'Unexpected field': `Skedar i papritur. Fushat: photos (deri në ${MAX_FIELD_PHOTOS}), problemPhotos (${MAX_PROBLEM_PHOTOS}), files (${MAX_FIELD_FILES}), voice (1)`,
    'Too many fields': 'Shumë fusha në formular',
    'Field value too long': 'Teksti është shumë i gjatë',
  };
}
