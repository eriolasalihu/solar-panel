import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  HttpException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { MAX_REPORT_PHOTOS } from '../../integrations/storage/project-files.storage';

// Multer's own errors are English ("File too large", "Unexpected field").
// Used with @UseFilters() on the upload routes to answer in Albanian.
const MESSAGES: Record<string, string> = {
  'File too large': 'Skedari është më i madh se 20 MB',
  'Too many files': `Mund të ngarkoni deri në ${MAX_REPORT_PHOTOS} foto`,
  'Unexpected field': `Skedar i papritur, ose më shumë se ${MAX_REPORT_PHOTOS} foto`,
  'Too many fields': 'Shumë fusha në formular',
  'Field value too long': 'Teksti është shumë i gjatë',
};

@Catch(HttpException)
export class UploadErrorsFilter extends BaseExceptionFilter {
  /** Subclasses replace some messages (other limits, other field names). */
  protected readonly messages: Record<string, string> = MESSAGES;

  catch(error: HttpException, host: ArgumentsHost) {
    const albanian = this.messages[error.message];
    if (!albanian) return super.catch(error, host);
    super.catch(
      error instanceof PayloadTooLargeException
        ? new PayloadTooLargeException(albanian)
        : new BadRequestException(albanian),
      host,
    );
  }
}
