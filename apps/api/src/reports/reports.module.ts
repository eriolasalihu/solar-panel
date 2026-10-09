import { Module } from '@nestjs/common';
import { CompanyModule } from '../company/company.module';
import { StockModule } from '../stock/stock.module';
import { CompanyReportService } from './company-report.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  // The company report reuses the stock numbers (StockService).
  imports: [CompanyModule, StockModule],
  controllers: [ReportsController],
  providers: [ReportsService, CompanyReportService],
})
export class ReportsModule {}
