import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { FinanceCostKind } from '@prisma/client';
import { Response } from 'express';
import { parseEnum } from '../../common/query';
import { kosovoDay } from '../../common/kosovo-time';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { Public } from '../../middlewares/auth/public.decorator';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import { ProductDocumentErrorsFilter } from '../../middlewares/upload/product-document-errors.filter';
import { CreateCostDto, UpdateCostDto } from './dto/cost.dto';
import {
  CreateSalaryPaymentDto,
  MONTH,
  MONTH_MESSAGE,
  SetSalaryDto,
} from './dto/salary.dto';
import { FinanceAccessGuard } from './finance-access.guard';
import { FinanceCostsService } from './finance-costs.service';
import { FinanceSalariesService } from './finance-salaries.service';

const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024; // 20 MB, like project documents
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const dayParam = (name: string, value?: string) => {
  if (value === undefined || value === '') return undefined;
  if (!DAY.test(value)) {
    throw new BadRequestException(`${name} duhet të jetë yyyy-MM-dd`);
  }
  return value;
};

// The finance office: bills received, expenses and salaries. Financa and
// the admins only (FinanceAccessGuard on every handler but the signed
// file link, which carries its own proof).
@ApiTags('Finance: office')
@Controller('finance')
export class FinanceOfficeController {
  constructor(
    private readonly costs: FinanceCostsService,
    private readonly salaries: FinanceSalariesService,
  ) {}

  // ---------- Costs: bills received and expenses ----------

  /** List bills (kind=BILL) or expenses (kind=EXPENSE), optionally from/to */
  @Get('costs')
  @UseGuards(FinanceAccessGuard)
  listCosts(
    @Query('kind') kind?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const parsed = parseEnum('kind', kind, FinanceCostKind);
    if (!parsed)
      throw new BadRequestException('Mungon «kind» (BILL ose EXPENSE)');
    return this.costs.list(parsed, dayParam('from', from), dayParam('to', to));
  }

  @Post('costs')
  @UseGuards(FinanceAccessGuard)
  createCost(@Body() dto: CreateCostDto, @CurrentUserId() userId: number) {
    return this.costs.create(dto, userId);
  }

  @Patch('costs/:id')
  @UseGuards(FinanceAccessGuard)
  updateCost(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCostDto,
  ) {
    return this.costs.update(id, dto);
  }

  @Delete('costs/:id')
  @UseGuards(FinanceAccessGuard)
  removeCost(@Param('id', ParseIntPipe) id: number) {
    return this.costs.remove(id);
  }

  /**
   * Keep the paper on a cost
   *
   * multipart/form-data, field "file": PDF, image, Word or Excel (checked
   * by content), up to 20 MB. Replaces the one already there.
   */
  @Post('costs/:id/file')
  @UseGuards(FinanceAccessGuard)
  @UseFilters(ProductDocumentErrorsFilter)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1, fields: 5 },
    }),
    CleanupUploadsInterceptor,
  )
  attach(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file)
      throw new BadRequestException('Zgjidhni skedarin (fusha «file»)');
    return this.costs.attach(id, file);
  }

  @Delete('costs/:id/file')
  @UseGuards(FinanceAccessGuard)
  detach(@Param('id', ParseIntPipe) id: number) {
    return this.costs.detach(id);
  }

  /** The paper itself (public, signed link from the list) */
  @Public()
  @Get('costs/:id/file/content')
  async content(
    @Param('id', ParseIntPipe) id: number,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Query('download') download: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!this.costs.verify(id, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e dokumentit është e pavlefshme ose ka skaduar',
      );
    }
    const doc = await this.costs.content(id, download === '1');
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    });
    return new StreamableFile(doc.stream, {
      type: doc.mimeType,
      disposition: doc.disposition,
      length: doc.size,
    });
  }

  // ---------- Salaries ----------

  /** One month's salaries (?month=2026-11; default: this month) */
  @Get('salaries')
  @UseGuards(FinanceAccessGuard)
  salariesOf(@Query('month') month?: string) {
    const value = month || kosovoDay(new Date()).slice(0, 7);
    if (!MONTH.test(value)) throw new BadRequestException(MONTH_MESSAGE);
    return this.salaries.month(value);
  }

  /** A person's monthly salary (null removes it) */
  @Put('salaries/employees/:employeeId')
  @UseGuards(FinanceAccessGuard)
  setSalary(
    @Param('employeeId', ParseIntPipe) employeeId: number,
    @Body() dto: SetSalaryDto,
  ) {
    return this.salaries.setSalary(employeeId, dto);
  }

  /** Mark a month's salary as paid (409 when it already is) */
  @Post('salaries/payments')
  @UseGuards(FinanceAccessGuard)
  pay(@Body() dto: CreateSalaryPaymentDto, @CurrentUserId() userId: number) {
    return this.salaries.pay(dto, userId);
  }

  @Delete('salaries/payments/:id')
  @UseGuards(FinanceAccessGuard)
  removePayment(@Param('id', ParseIntPipe) id: number) {
    return this.salaries.removePayment(id);
  }
}
