import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { join, resolve } from 'path';
import { UploadsModule } from '../../integrations/storage/uploads.module';
import { FinanceAccessGuard } from './finance-access.guard';
import { FinanceCostsService } from './finance-costs.service';
import { FinanceOfficeController } from './finance-office.controller';
import { FinanceSalariesService } from './finance-salaries.service';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';

@Module({
  imports: [
    UploadsModule,
    // The paper of a cost: UPLOADS_DIR/tmp first (random name), then the
    // content check moves it into finance/costs/{id}/.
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
  controllers: [FinanceController, FinanceOfficeController],
  providers: [
    FinanceService,
    FinanceCostsService,
    FinanceSalariesService,
    FinanceAccessGuard,
  ],
})
export class FinanceModule {}
