import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { join, resolve } from 'path';
import { NotificationsModule } from '../notifications/notifications.module';
import { UploadsModule } from '../../integrations/storage/uploads.module';
import {
  MAX_FILE_BYTES,
  MAX_REPORT_PHOTOS,
} from '../../integrations/storage/project-files.storage';
import { ProjectWorkService } from './project-work.service';
import { ProjectsWorkspaceController } from './projects-workspace.controller';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [
    // Financa v2: a phase or step done can make a këst ready.
    FinanceModule,
    NotificationsModule,
    UploadsModule,
    // Uploads go to UPLOADS_DIR/tmp under a random name first; the service
    // checks the content and moves them into the project's folder.
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        storage: diskStorage({
          destination: join(
            resolve(config.get<string>('UPLOADS_DIR') || './uploads'),
            'tmp',
          ),
          filename: (_req, _file, cb) => cb(null, randomUUID()),
        }),
        limits: {
          fileSize: MAX_FILE_BYTES,
          files: MAX_REPORT_PHOTOS,
          fields: 10,
          fieldSize: 64 * 1024,
        },
      }),
    }),
  ],
  // Workspace first: its fixed paths must win over /projects/:id.
  controllers: [ProjectsWorkspaceController, ProjectsController],
  providers: [ProjectsService, ProjectWorkService],
  // Leads use the same create path when converting; the engineer workspace
  // moves stages and stores report files through the same services.
  // (UploadsModule: the storage and the upload cleanup.)
  exports: [ProjectsService, ProjectWorkService, UploadsModule],
})
export class ProjectsModule {}
