import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { join, resolve } from 'path';
import { UploadsModule } from '../../integrations/storage/uploads.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProjectsModule } from '../projects/projects.module';
import { TerreniEventsService } from './terreni-events.service';
import { TerreniFazatController } from './terreni-fazat.controller';
import { TerreniFazatJobsService } from './terreni-fazat-jobs.service';
import { TerreniFazatReadsController } from './terreni-fazat-reads.controller';
import { TerreniFazatReadsService } from './terreni-fazat-reads.service';
import { TerreniFazatService } from './terreni-fazat.service';
import { TerreniMyController } from './terreni-my.controller';
import { TerreniProjectsService } from './terreni-projects.service';
import { TerreniRemindersService } from './terreni-reminders.service';
import { TerreniReportersService } from './terreni-reporters.service';
import { TerreniReportsService } from './terreni-reports.service';
import { TerreniArchiveService } from './terreni-archive.service';
import { TerreniChecksService } from './terreni-checks.service';
import { TerreniPdfService } from './terreni-pdf.service';
import { TerreniSheetService } from './terreni-sheet.service';
import { TerreniStateService } from './terreni-state.service';
import { TerreniStreamService } from './terreni-stream.service';
import { TerreniTemplateService } from './terreni-template.service';
import { TerreniController } from './terreni.controller';
import { TerreniGuard } from './terreni.guard';

// Terreni · Projekte në tokë: the engineer's 19-phase blueprint on ground
// projects, the field reports (phone + PIN reporters, offline queue), the
// review, the progress engine (shared/terreni-progress.ts), the Harta, the
// plan and the live events. Contract: docs/terreni-toke/api.md.
@Module({
  imports: [
    // Financa v2: a phase or step done can make a këst ready.
    FinanceModule,
    NotificationsModule,
    // ProjectsService (phases move the project stage) and the stage links.
    ProjectsModule,
    // Storage (photos, signed links) and the upload cleanup.
    UploadsModule,
    // Photo uploads land in UPLOADS_DIR/tmp under a random name; the
    // service checks the content and moves them to terreni/{project}/{report}/.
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
      }),
    }),
  ],
  // TerreniMyController first: its fixed "my/…" paths.
  controllers: [
    TerreniMyController,
    TerreniFazatReadsController,
    TerreniFazatController,
    TerreniController,
  ],
  providers: [
    TerreniTemplateService,
    TerreniStateService,
    TerreniProjectsService,
    TerreniFazatService,
    TerreniFazatJobsService,
    TerreniFazatReadsService,
    TerreniReportsService,
    TerreniChecksService,
    TerreniSheetService,
    TerreniArchiveService,
    TerreniPdfService,
    TerreniReportersService,
    TerreniRemindersService,
    TerreniEventsService,
    TerreniStreamService,
    TerreniGuard,
  ],
  exports: [
    TerreniTemplateService,
    TerreniStateService,
    TerreniProjectsService,
    TerreniReportsService,
    TerreniReportersService,
    TerreniRemindersService,
    TerreniEventsService,
  ],
})
export class TerreniModule {}
