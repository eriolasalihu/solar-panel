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
import { FinanceContractsService } from './v2/finance-contracts.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { FinanceBankController } from './v2/finance-bank.controller';
import { FinanceAssistantToolsService } from './v2/finance-assistant-tools.service';
import { FinanceProjectsController } from './v2/finance-projects.controller';
import { FinanceProjectsService } from './v2/finance-projects.service';
import { FinanceBankService } from './v2/finance-bank.service';
import { FinanceBillsService } from './v2/finance-bills.service';
import { FinanceLoansService } from './v2/finance-loans.service';
import { FinancePlanningService } from './v2/finance-planning.service';
import { FinanceMoneyOutController } from './v2/finance-money-out.controller';
import { FinanceSuppliersService } from './v2/finance-suppliers.service';
import { FinanceInvoiceReaderService } from './v2/finance-invoice-reader.service';
import { FinanceDocumentsService } from './v2/finance-documents.service';
import { FinanceInvoicesService } from './v2/finance-invoices.service';
import { FinanceOverviewService } from './v2/finance-overview.service';
import { FinanceSettingsService } from './v2/finance-settings.service';
import {
  FinanceV2Controller,
  FinanceV2FilesController,
  FinanceV2StatusController,
} from './v2/finance-v2.controller';
import { FinanceV2Guard } from './v2/finance-v2.guard';

@Module({
  imports: [
    UploadsModule,
    NotificationsModule,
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
  controllers: [
    FinanceController,
    FinanceOfficeController,
    // Financa v2 (FINANCA_V2): 404 while the flag is off, but the status.
    FinanceV2StatusController,
    FinanceV2FilesController,
    FinanceV2Controller,
    FinanceMoneyOutController,
    FinanceBankController,
    FinanceProjectsController,
  ],
  providers: [
    FinanceService,
    FinanceCostsService,
    FinanceSalariesService,
    FinanceAccessGuard,
    FinanceV2Guard,
    FinanceSettingsService,
    FinanceContractsService,
    FinanceInvoicesService,
    FinanceOverviewService,
    FinanceDocumentsService,
    FinanceInvoiceReaderService,
    FinanceBillsService,
    FinanceSuppliersService,
    FinanceBankService,
    FinanceLoansService,
    FinancePlanningService,
    FinanceProjectsService,
    FinanceAssistantToolsService,
  ],
  // The project phases tell the contracts when a këst becomes ready.
  exports: [FinanceContractsService],
})
export class FinanceModule {}
