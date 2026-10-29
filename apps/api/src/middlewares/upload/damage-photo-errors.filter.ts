import { Catch, HttpException } from '@nestjs/common';
import { UploadErrorsFilter } from './upload-errors.filter';
import { MAX_DAMAGE_PHOTOS } from '../../modules/stock/damage.service';

// Multer's English errors for the damage report photos (6 × 10 MB).
@Catch(HttpException)
export class DamagePhotoErrorsFilter extends UploadErrorsFilter {
  protected readonly messages: Record<string, string> = {
    'File too large': 'Secila foto duhet të jetë deri në 10 MB',
    'Too many files': `Mund të ngarkoni deri në ${MAX_DAMAGE_PHOTOS} foto`,
    'Unexpected field': `Dërgoni fotot në fushën «photos» (deri në ${MAX_DAMAGE_PHOTOS})`,
    'Too many fields': 'Shumë fusha në formular',
    'Field value too long': 'Teksti është shumë i gjatë',
  };
}
