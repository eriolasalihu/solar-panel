import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { join, resolve } from 'path';
import { UploadsModule } from '../../integrations/storage/uploads.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { EmployeeProfileController } from './employee-profile.controller';
import { EmployeeProfileService } from './employee-profile.service';
import { LeaveData } from './leave-data';
import { LeaveController } from './leave.controller';
import { CertificatesService } from './certificates.service';
import { HolidaysService } from './holidays.service';
import { LeaveOverviewService } from './leave-overview.service';
import { LeaveService } from './leave.service';
import { ProfileEditsService } from './profile-edits.service';
import { PayController } from './pay.controller';
import { PayService } from './pay.service';
import { ProfileAssistantToolsService } from './profile-assistant-tools.service';
import { ProfileRemindersService } from './profile-reminders.service';

// Profili i punonjësit (docs/profili/PROFILI-SPEC.md), behind
// EMPLOYEE_PROFILE. Files go through the shared uploads storage (R2 when
// R2_* are set) into employees/{id}/, reached only by signed links.
@Module({
  imports: [
    UploadsModule,
    NotificationsModule,
    // Uploads land in UPLOADS_DIR/tmp under a random name; the service
    // checks the content and moves them to employees/{id}/.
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
  // LeaveController and PayController first: their static paths
  // (holidays, leave/…, salaries/…) must be matched before
  // EmployeeProfileController's ":id".
  controllers: [LeaveController, PayController, EmployeeProfileController],
  providers: [
    EmployeeProfileService,
    LeaveService,
    HolidaysService,
    LeaveOverviewService,
    ProfileEditsService,
    LeaveData,
    PayService,
    CertificatesService,
    ProfileAssistantToolsService,
    ProfileRemindersService,
  ],
  exports: [EmployeeProfileService, LeaveService, LeaveData, PayService],
})
export class EmployeeProfileModule {}
