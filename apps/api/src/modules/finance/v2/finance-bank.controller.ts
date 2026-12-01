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
import {
  BankAccountDto,
  CreateLoanDto,
  KartelaCompareDto,
  LinkBankLineDto,
  MarkLoanLinePaidDto,
  NewLoanPlanDto,
  OverdraftDto,
  PlannedPaymentDto,
  ProposeBankImportDto,
  ReadLoanPlanDto,
  TaxDeadlineDto,
  UpdateLoanDto,
} from './dto/bank.dto';
import { CancelDto } from './dto/contracts.dto';
import { FinanceBankService } from './finance-bank.service';
import { FinanceLoansService } from './finance-loans.service';
import { FinancePlanningService } from './finance-planning.service';
import { FinanceUser } from './finance-v2.access';
import { FinanceActor, FinanceCan, FinanceV2Guard } from './finance-v2.guard';

// Phase 3 (spec 6.4, 6.6, 6.7, 7.2–7.4, 8.6, 8.9): Pagesat & Banka, the
// loan and overdraft, the forecast, the tax calendar, Krahaso me Pro-Data.

@ApiTags('Finance v2')
@Controller('finance/v2')
@UseGuards(FinanceV2Guard)
export class FinanceBankController {
  constructor(
    private readonly bank: FinanceBankService,
    private readonly loans: FinanceLoansService,
    private readonly planning: FinancePlanningService,
  ) {}

  // ---------- Bank ----------

  @Get('bank/accounts')
  accounts() {
    return this.bank.accounts();
  }

  @Patch('bank/accounts/:id')
  @FinanceCan('importBank')
  updateAccount(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BankAccountDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.bank.updateAccount(id, dto, actor);
  }

  @Get('bank/lines')
  lines(
    @Query('accountId') accountId?: string,
    @Query('unlinked') unlinked?: string,
    @Query('take') take?: string,
  ) {
    return this.bank.lines({
      accountId: parseWholeNumber('accountId', accountId) ?? undefined,
      unlinked: unlinked === 'true' || unlinked === '1',
      take: parseWholeNumber('take', take) ?? undefined,
    });
  }

  /** "Lidh": a line the app could not place. */
  @Post('bank/lines/:id/link')
  @FinanceCan('importBank')
  @HttpCode(200)
  linkLine(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LinkBankLineDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.bank.linkLine(id, dto, actor);
  }

  @Get('bank/imports')
  imports() {
    return this.bank.imports();
  }

  @Get('bank/imports/:id')
  getImport(@Param('id', ParseIntPipe) id: number) {
    return this.bank.getImport(id);
  }

  /** Upload → proposal: the stored Excel is read; nothing is written yet. */
  @Post('bank/imports')
  @FinanceCan('importBank')
  propose(
    @Body() dto: ProposeBankImportDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.bank.propose(dto, actor);
  }

  @Post('bank/imports/:id/confirm')
  @FinanceCan('importBank')
  @HttpCode(200)
  confirm(
    @Param('id', ParseIntPipe) id: number,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.bank.confirm(id, actor);
  }

  @Post('bank/imports/:id/cancel')
  @FinanceCan('importBank')
  @HttpCode(200)
  cancelImport(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.bank.cancelImport(id, dto, actor);
  }

  @Get('bank/supplier-payments')
  supplierPayments() {
    return this.bank.supplierPayments();
  }

  // ---------- Loan and overdraft ----------

  @Get('loans')
  listLoans() {
    return this.loans.loans();
  }

  @Get('loans/:id')
  getLoan(@Param('id', ParseIntPipe) id: number) {
    return this.loans.loan(id);
  }

  /** Reads an uploaded plan (Excel or PDF) and checks it; saves nothing. */
  @Post('loans/read-plan')
  @FinanceCan('importBank')
  @HttpCode(200)
  readPlan(@Body() dto: ReadLoanPlanDto) {
    return this.loans.readPlan(dto);
  }

  @Post('loans')
  @FinanceCan('importBank')
  createLoan(@Body() dto: CreateLoanDto, @FinanceActor() actor: FinanceUser) {
    return this.loans.create(dto, actor);
  }

  @Post('loans/:id/plan')
  @FinanceCan('importBank')
  newPlan(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: NewLoanPlanDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.loans.newPlan(id, dto, actor);
  }

  @Patch('loans/:id')
  @FinanceCan('importBank')
  updateLoan(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLoanDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.loans.update(id, dto, actor);
  }

  @Post('loan-lines/:id/paid')
  @FinanceCan('importBank')
  @HttpCode(200)
  markLoanLinePaid(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MarkLoanLinePaidDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.loans.markPaid(id, dto, actor);
  }

  @Post('overdrafts')
  @FinanceCan('importBank')
  @HttpCode(200)
  setOverdraft(@Body() dto: OverdraftDto, @FinanceActor() actor: FinanceUser) {
    return this.loans.setOverdraft(dto, actor);
  }

  @Post('overdrafts/:id/cancel')
  @FinanceCan('importBank')
  @HttpCode(200)
  cancelOverdraft(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.loans.cancelOverdraft(id, dto, actor);
  }

  // ---------- Pagesat e planifikuara ----------

  @Get('planned-payments')
  planned() {
    return this.planning.planned();
  }

  @Post('planned-payments')
  @FinanceCan('planPayments')
  addPlanned(
    @Body() dto: PlannedPaymentDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.planning.addPlanned(dto, actor);
  }

  @Post('planned-payments/:id/done')
  @FinanceCan('planPayments')
  @HttpCode(200)
  donePlanned(
    @Param('id', ParseIntPipe) id: number,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.planning.donePlanned(id, actor);
  }

  @Post('planned-payments/:id/cancel')
  @FinanceCan('planPayments')
  @HttpCode(200)
  cancelPlanned(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.planning.cancelPlanned(id, dto, actor);
  }

  // ---------- Kalendari tatimor ----------

  @Get('taxes')
  taxes() {
    return this.planning.taxes();
  }

  @Post('taxes/:id/done')
  @FinanceCan('importBank')
  @HttpCode(200)
  taxDone(
    @Param('id', ParseIntPipe) id: number,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.planning.setTaxDone(id, true, actor);
  }

  @Post('taxes/:id/reopen')
  @FinanceCan('importBank')
  @HttpCode(200)
  taxReopen(
    @Param('id', ParseIntPipe) id: number,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.planning.setTaxDone(id, false, actor);
  }

  @Patch('taxes/:id')
  @FinanceCan('importBank')
  updateTax(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TaxDeadlineDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.planning.updateTax(id, dto, actor);
  }

  // ---------- Forecast and Pro-Data comparison ----------

  @Get('forecast')
  forecast() {
    return this.planning.forecast();
  }

  @Post('suppliers/:id/kartela')
  @FinanceCan('importBank')
  @HttpCode(200)
  compareKartela(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: KartelaCompareDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.planning.compareKartela(id, dto, actor);
  }
}
