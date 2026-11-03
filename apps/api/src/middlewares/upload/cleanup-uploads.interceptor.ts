import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request } from 'express';
import { finalize } from 'rxjs';
import { ProjectFilesStorage } from '../../integrations/storage/project-files.storage';

// Multer saves uploads to UPLOADS_DIR/tmp before the handler runs. Whatever
// happens next (a validation error, a rejected type, success), the temporary
// copies are removed afterwards; kept files were already moved away.
// Put it after the multer interceptor: @UseInterceptors(FileInterceptor(..), CleanupUploadsInterceptor)
@Injectable()
export class CleanupUploadsInterceptor implements NestInterceptor {
  constructor(private readonly storage: ProjectFilesStorage) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<Request>();
    return next.handle().pipe(
      finalize(() => {
        const files: Express.Multer.File[] = [];
        if (request.file) files.push(request.file);
        const many = request.files;
        if (Array.isArray(many)) files.push(...many);
        else if (many) files.push(...Object.values(many).flat());
        void this.storage.discardUploads(files).catch(() => undefined);
      }),
    );
  }
}
