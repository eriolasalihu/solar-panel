import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUserId } from '../auth/current-user.decorator';
import { parseEnum, parseWholeNumber } from '../common/query';
import { CreateInvoiceDto, UpdateInvoiceDto } from './dto/invoice.dto';
import { CreatePaymentDto } from './dto/payment.dto';
import { FinanceService, InvoiceStatus } from './finance.service';

// Invoices and payments: everything starts with /finance.
@Controller('finance')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  // Totals for the finance dashboard.
  @Get('summary')
  summary() {
    return this.finance.summary();
  }

  // ---------- Invoices ----------

  // Optional filters: /finance/invoices?status=OVERDUE&projectId=5
  @Get('invoices')
  findInvoices(
    @Query('status') status?: string,
    @Query('projectId') projectId?: string,
  ) {
    return this.finance.findInvoices({
      status: parseEnum('status', status, InvoiceStatus),
      projectId: parseWholeNumber('projectId', projectId),
    });
  }

  @Get('invoices/:id')
  findInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.finance.findInvoice(id);
  }

  @Post('invoices')
  createInvoice(
    @Body() dto: CreateInvoiceDto,
    @CurrentUserId() userId: number,
  ) {
    return this.finance.createInvoice(dto, userId);
  }

  @Patch('invoices/:id')
  updateInvoice(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInvoiceDto,
  ) {
    return this.finance.updateInvoice(id, dto);
  }

  @Delete('invoices/:id')
  removeInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.finance.removeInvoice(id);
  }

  @Post('invoices/:id/cancel')
  @HttpCode(200)
  cancelInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.finance.cancelInvoice(id);
  }

  @Post('invoices/:id/reopen')
  @HttpCode(200)
  reopenInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.finance.reopenInvoice(id);
  }

  // ---------- Payments ----------

  // Returns the updated invoice.
  @Post('invoices/:id/payments')
  addPayment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.finance.addPayment(id, dto);
  }

  // Returns the updated invoice.
  @Delete('payments/:id')
  removePayment(@Param('id', ParseIntPipe) id: number) {
    return this.finance.removePayment(id);
  }

  // ---------- One deal ----------

  @Get('projects/:projectId')
  projectFinance(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.finance.projectFinance(projectId);
  }
}
