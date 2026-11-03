import { UseFilters, UseInterceptors, applyDecorators } from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import { FieldUploadErrorsFilter } from '../../middlewares/upload/field-upload-errors.filter';
import {
  MAX_FIELD_FILE_BYTES,
  MAX_FIELD_FILES,
  MAX_FIELD_PHOTOS,
  MAX_PROBLEM_PHOTOS,
  ReportUploads,
} from './field-reports.service';

type Files = Record<string, Express.Multer.File[] | undefined> | undefined;

/**
 * The daily report's multipart parts: photos, problemPhotos, files (each
 * also accepted with "[]"), voice. Multer writes to UPLOADS_DIR/tmp; the
 * cleanup interceptor removes whatever wasn't kept.
 */
export const ReportUploadsInterceptor = () =>
  applyDecorators(
    UseFilters(FieldUploadErrorsFilter),
    UseInterceptors(
      FileFieldsInterceptor(
        [
          { name: 'photos', maxCount: MAX_FIELD_PHOTOS },
          { name: 'photos[]', maxCount: MAX_FIELD_PHOTOS },
          { name: 'problemPhotos', maxCount: MAX_PROBLEM_PHOTOS },
          { name: 'problemPhotos[]', maxCount: MAX_PROBLEM_PHOTOS },
          { name: 'files', maxCount: MAX_FIELD_FILES },
          { name: 'files[]', maxCount: MAX_FIELD_FILES },
          { name: 'voice', maxCount: 1 },
        ],
        {
          limits: {
            fileSize: MAX_FIELD_FILE_BYTES,
            files: MAX_FIELD_PHOTOS + MAX_PROBLEM_PHOTOS + MAX_FIELD_FILES + 1,
            fields: 30,
            fieldSize: 64 * 1024,
          },
        },
      ),
      CleanupUploadsInterceptor,
    ),
  );

export const toUploads = (files: Files): ReportUploads => ({
  photos: [...(files?.photos ?? []), ...(files?.['photos[]'] ?? [])],
  problemPhotos: [
    ...(files?.problemPhotos ?? []),
    ...(files?.['problemPhotos[]'] ?? []),
  ],
  files: [...(files?.files ?? []), ...(files?.['files[]'] ?? [])],
  voice: files?.voice?.[0] ?? null,
});
