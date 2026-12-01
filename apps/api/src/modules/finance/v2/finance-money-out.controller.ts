import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { parseWholeNumber } from '../../../common/query';
import { CancelDto } from './dto/contracts.dto';
import {
  BillDecisionDto,
  BillNoteDto,
  CreateBillDto,
  CreateSupplierDto,
  CreditNoteDto,
  SupplierBankAccountDto,
  SupplierCreditNoteDto,
  SupplierPaymentDto,
  UpdateBillDto,
  UpdateSupplierFiscalDto,
  VerifyBankAccountDto,
} from './dto/money-out.dto';
import { FinanceBillsService } from './finance-bills.service';
import { FinanceInvoiceReaderService } from './finance-invoice-reader.service';
import { FinanceInvoicesService } from './finance-invoices.service';
import { FinanceSuppliersService } from './finance-suppliers.service';
import { FinanceUser } from './finance-v2.access';
import { FinanceActor, FinanceCan, FinanceV2Guard } from './finance-v2.guard';

// Phase 2 (spec 6.2, 6.3, 8.4, 8.5, 8.8): Faturat e marra, the bill check
// page, Furnitorët and the supplier card, credit notes, supplier payments.

@ApiTags('Finance v2')
@Controller('finance/v2')
@UseGuards(FinanceV2Guard)
export class FinanceMoneyOutController {
  constructor(
    private readonly bills: FinanceBillsService,
    private readonly suppliers: FinanceSuppliersService,
    private readonly invoices: FinanceInvoicesService,
    private readonly reader: FinanceInvoiceReaderService,
  ) {}

  // ---------- Faturat e marra ----------

  @Get('bills/summary')
  billsSummary(@Query('year') year?: string) {
    return this.bills.summary(parseWholeNumber('year', year) ?? undefined);
  }

  @Get('bills')
  listBills() {
    return this.bills.list();
  }

  @Get('bills/contested')
  contestedBills() {
    return this.bills.contested();
  }

  @Get('bills/categories')
  categories() {
    return this.bills.categories();
  }

  @Get('bills/:id')
  getBill(@Param('id', ParseIntPipe) id: number) {
    return this.bills.get(id);
  }

  @Get('bills/:id/history')
  billHistory(@Param('id', ParseIntPipe) id: number) {
    return this.bills.history(id);
  }

  @Post('bills')
  @FinanceCan('writeBills')
  createBill(@Body() dto: CreateBillDto, @FinanceActor() actor: FinanceUser) {
    return this.bills.create(dto, actor);
  }

  @Patch('bills/:id')
  @FinanceCan('writeBills')
  updateBill(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBillDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.bills.update(id, dto, actor);
  }

  @Post('bills/:id/note')
  @FinanceCan('writeBills')
  @HttpCode(200)
  billNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BillNoteDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.bills.setNote(id, dto, actor);
  }

  /** "Prano diferencën" / "Kërko notë kreditore": owners only. */
  @Post('bills/:id/decision')
  @FinanceCan('decideContested')
  @HttpCode(200)
  decideBill(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BillDecisionDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.bills.decide(id, dto, actor);
  }

  @Post('bills/:id/credit-notes')
  @FinanceCan('writeBills')
  billCreditNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreditNoteDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.bills.addCreditNote(id, dto, actor);
  }

  @Post('bills/:id/cancel')
  @FinanceCan('writeBills')
  @HttpCode(200)
  cancelBill(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.bills.cancel(id, dto, actor);
  }

  /** The assistant reads an uploaded supplier bill (7.1); nothing is saved. */
  @Post('documents/:id/read-bill')
  @FinanceCan('writeBills')
  @HttpCode(200)
  readBill(@Param('id', ParseIntPipe) id: number) {
    return this.reader.readBill(id);
  }

  // ---------- Credit notes to clients ----------

  @Post('invoices/:id/credit-notes')
  @FinanceCan('writeInvoices')
  invoiceCreditNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreditNoteDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.invoices.addCreditNote(id, dto, actor);
  }

  @Post('credit-notes/:id/cancel')
  @FinanceCan('writeBills')
  @HttpCode(200)
  cancelCreditNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.suppliers.cancelCreditNote(id, dto, actor);
  }

  // ---------- Furnitorët ----------

  @Get('suppliers')
  listSuppliers() {
    return this.suppliers.list();
  }

  @Get('suppliers/options')
  supplierOptions() {
    return this.suppliers.options();
  }

  @Get('clients')
  listClients() {
    return this.suppliers.clients();
  }

  @Get('suppliers/:id')
  getSupplier(@Param('id', ParseIntPipe) id: number) {
    return this.suppliers.get(id);
  }

  @Post('suppliers')
  @FinanceCan('writeBills')
  createSupplier(
    @Body() dto: CreateSupplierDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.suppliers.create(dto, actor);
  }

  @Patch('suppliers/:id')
  @FinanceCan('writeBills')
  updateSupplier(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSupplierFiscalDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.suppliers.updateFiscal(id, dto, actor);
  }

  @Post('suppliers/:id/bank-accounts')
  @FinanceCan('writeBills')
  addBankAccount(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SupplierBankAccountDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.suppliers.addBankAccount(id, dto, actor);
  }

  @Post('supplier-bank-accounts/:id/verify')
  @FinanceCan('writeBills')
  @HttpCode(200)
  verifyBankAccount(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VerifyBankAccountDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.suppliers.verifyBankAccount(id, dto, actor);
  }

  @Post('supplier-bank-accounts/:id/cancel')
  @FinanceCan('writeBills')
  @HttpCode(200)
  cancelBankAccount(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.suppliers.cancelBankAccount(id, dto, actor);
  }

  @Post('suppliers/:id/payments')
  @FinanceCan('payOut')
  addPayment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SupplierPaymentDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.suppliers.addPayment(id, dto, actor);
  }

  @Post('supplier-payments/:id/cancel')
  @FinanceCan('payOut')
  @HttpCode(200)
  cancelPayment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.suppliers.cancelPayment(id, dto, actor);
  }

  @Post('suppliers/:id/credit-notes')
  @FinanceCan('writeBills')
  supplierCreditNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SupplierCreditNoteDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.suppliers.addCreditNote(id, dto, actor);
  }
}
