import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { join, resolve } from 'path';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProjectsModule } from '../projects/projects.module';
import { StockModule } from '../stock/stock.module';
import { FieldDraftsService } from './field-drafts.service';
import { FieldWeatherService } from './field-weather.service';
import { FieldEventsService } from './field-events.service';
import { FieldMyController } from './field-my.controller';
import { FieldRemindersService } from './field-reminders.service';
import { FieldReportViews } from './field-report-view';
import { FieldReportsService } from './field-reports.service';
import { FieldStreamService } from './field-stream.service';
import { FieldWorkersController } from './field-workers.controller';
import { FieldWorkersService } from './field-workers.service';
import { FieldController } from './field.controller';
import { FieldService } from './field.service';

// Field execution ("Puna në terren"): the client's 10-phase process, the
// daily reports from the subcontractor's site foreman (phone + PIN), Rroni's
// review, progress/forecast, live events and the 17:00 reminder.
@Module({
  imports: [
    NotificationsModule,
    // ProjectsService (stage sync) + UploadsModule (storage, signed links).
    ProjectsModule,
    // Stock requests from a report's material lines; product photo links.
    StockModule,
    // Uploads land in UPLOADS_DIR/tmp under a random name; the service checks
    // the content and moves them to field/{reportId}/.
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
  // FieldMyController first: its fixed "my/…" paths.
  controllers: [FieldMyController, FieldWorkersController, FieldController],
  providers: [
    FieldService,
    FieldReportsService,
    FieldReportViews,
    FieldWorkersService,
    FieldEventsService,
    FieldStreamService,
    FieldRemindersService,
    FieldDraftsService,
    FieldWeatherService,
  ],
  exports: [
    FieldService,
    FieldReportsService,
    FieldRemindersService,
    FieldWorkersService,
  ],
})
export class FieldModule {}
