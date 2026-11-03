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
import { ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { parseEnum, parseWholeNumber } from '../../common/query';
import { CreateInvoiceDto, UpdateInvoiceDto } from './dto/invoice.dto';
import { CreatePaymentDto } from './dto/payment.dto';
import { FinanceService, InvoiceStatus } from './finance.service';

// Invoices and payments: everything starts with /finance.
@ApiTags('Finance')
@Controller('finance')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  /**
   * Get the finance totals
   *
   * Totals for the finance dashboard.
   */
  @Get('summary')
  summary() {
    return this.finance.summary();
  }

  /**
   * List invoices
   *
   * Optional filters: /finance/invoices?status=OVERDUE&projectId=5
   */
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

  /** Get an invoice */
  @Get('invoices/:id')
  findInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.finance.findInvoice(id);
  }

  /** Create an invoice */
  @Post('invoices')
  createInvoice(
    @Body() dto: CreateInvoiceDto,
    @CurrentUserId() userId: number,
  ) {
    return this.finance.createInvoice(dto, userId);
  }

  /** Update an invoice */
  @Patch('invoices/:id')
  updateInvoice(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInvoiceDto,
  ) {
    return this.finance.updateInvoice(id, dto);
  }

  /** Delete an invoice */
  @Delete('invoices/:id')
  removeInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.finance.removeInvoice(id);
  }

  /** Cancel an invoice */
  @Post('invoices/:id/cancel')
  @HttpCode(200)
  cancelInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.finance.cancelInvoice(id);
  }

  /** Reopen a cancelled invoice */
  @Post('invoices/:id/reopen')
  @HttpCode(200)
  reopenInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.finance.reopenInvoice(id);
  }

  /**
   * Record a payment on an invoice
   *
   * Returns the updated invoice.
   */
  @Post('invoices/:id/payments')
  addPayment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.finance.addPayment(id, dto);
  }

  /**
   * Delete a payment
   *
   * Returns the updated invoice.
   */
  @Delete('payments/:id')
  removePayment(@Param('id', ParseIntPipe) id: number) {
    return this.finance.removePayment(id);
  }

  /** Get a project's invoices and payments */
  @Get('projects/:projectId')
  projectFinance(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.finance.projectFinance(projectId);
  }
}
