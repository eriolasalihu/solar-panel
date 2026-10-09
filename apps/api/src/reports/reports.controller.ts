import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { SendReportDto } from './dto/send-report.dto';
import { CompanyReportService } from './company-report.service';
import { ReportsService } from './reports.service';

// The weekly report: /reports/weekly?date=2026-10-02 (any day in the week).
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly companyReport: CompanyReportService,
  ) {}

  @Get('weekly')
  weekly(@Query('date') date?: string) {
    return this.reports.weekly(date);
  }

  // The company report ("Raport"): /reports/company?date=2026-10-06, same week rule.
  @Get('company')
  company(@Query('date') date?: string) {
    return this.companyReport.report(date);
  }

  // Download as PDF.
  @Get('weekly/pdf')
  async pdf(@Res() res: Response, @Query('date') date?: string) {
    const { buffer, filename } = await this.reports.pdf(date);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // Email the PDF to the chosen people. 503 if SMTP isn't set up.
  @Post('weekly/send')
  @HttpCode(200)
  send(@Body() dto: SendReportDto) {
    return this.reports.send(dto.date, dto.employeeIds);
  }

  // Whether email sending is set up (so the UI can explain instead of failing).
  @Get('mail-status')
  mailStatus() {
    return this.reports.mailStatus();
  }
}
