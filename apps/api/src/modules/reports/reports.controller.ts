import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { SendReportDto } from './dto/send-report.dto';
import { CompanyReportService } from './company-report.service';
import { NoLogisticsGuard } from '../../middlewares/auth/no-logistics.guard';
import { ReportsService } from './reports.service';

// The weekly report: /reports/weekly?date=2026-10-02 (any day in the week).
// The company-wide reports are closed to the stock manager (NoLogisticsGuard);
// he has /reports/stock.
@ApiTags('Reports')
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly companyReport: CompanyReportService,
  ) {}

  /** Get the weekly report */
  @Get('weekly')
  @UseGuards(NoLogisticsGuard)
  weekly(@Query('date') date?: string) {
    return this.reports.weekly(date);
  }

  /**
   * Get the company report
   *
   * The company report ("Raport"): /reports/company?date=2026-10-06, same week rule.
   */
  @Get('company')
  @UseGuards(NoLogisticsGuard)
  company(@Query('date') date?: string) {
    return this.companyReport.report(date);
  }

  /**
   * Get the stock report
   *
   * The company report's stock tab on its own, for everyone (the stock
   * manager's report): /reports/stock?date=2026-10-06 -> { week, stock },
   * the same shapes as in /reports/company.
   */
  @Get('stock')
  stock(@Query('date') date?: string) {
    return this.companyReport.stockReport(date);
  }

  /**
   * Download the weekly report as PDF
   *
   * Download as PDF.
   */
  @Get('weekly/pdf')
  @UseGuards(NoLogisticsGuard)
  async pdf(@Res() res: Response, @Query('date') date?: string) {
    const { buffer, filename } = await this.reports.pdf(date);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  /**
   * Email the weekly report
   *
   * Email the PDF to the chosen people. 503 if SMTP isn't set up.
   */
  @Post('weekly/send')
  @HttpCode(200)
  @UseGuards(NoLogisticsGuard)
  send(@Body() dto: SendReportDto) {
    return this.reports.send(dto.date, dto.employeeIds);
  }

  /**
   * Check whether email sending is set up
   *
   * Whether email sending is set up (so the UI can explain instead of failing).
   */
  @Get('mail-status')
  mailStatus() {
    return this.reports.mailStatus();
  }
}
