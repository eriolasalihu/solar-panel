import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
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
import { FinanceContractType, FinanceDocumentType } from '@prisma/client';
import { Response } from 'express';
import { parseEnum } from '../../../common/query';
import { PrismaService } from '../../../database/prisma.service';
import { CurrentUserId } from '../../../middlewares/auth/current-user.decorator';
import { Public } from '../../../middlewares/auth/public.decorator';
import { CleanupUploadsInterceptor } from '../../../middlewares/upload/cleanup-uploads.interceptor';
import { ProductDocumentErrorsFilter } from '../../../middlewares/upload/product-document-errors.filter';
import {
  CancelDto,
  CreateAnnexDto,
  CreateContractDto,
  CreateGuaranteeDto,
  InstallmentExpectedDto,
  ReplacePlanDto,
  UpdateContractDto,
} from './dto/contracts.dto';
import {
  CreateLooseReceiptDto,
  CreateReceiptDto,
  CreateSalesInvoiceDto,
  SetProdataNoDto,
} from './dto/invoices.dto';
import { FinanceContractsService } from './finance-contracts.service';
import { FinanceDocumentsService } from './finance-documents.service';
import { FinanceInvoiceReaderService } from './finance-invoice-reader.service';
import { FinanceInvoicesService } from './finance-invoices.service';
import { FinanceOverviewService } from './finance-overview.service';
import {
  FINANCE_SETTING_DEFAULTS,
  FinanceSettingKey,
  FinanceSettingsService,
} from './finance-settings.service';
import {
  financaV2Enabled,
  financePermissionsOf,
  financeRolesOf,
  FinanceUser,
  financeUserSelect,
} from './finance-v2.access';
import { FinanceActor, FinanceCan, FinanceV2Guard } from './finance-v2.guard';

const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** The records a document may be linked to (phases 1 to 3). */
const LINKABLE = [
  'Invoice',
  'Payment',
  'FinanceContract',
  'FinanceContractAnnex',
  'FinanceBill',
  'FinanceCreditNote',
  'FinanceSupplierPayment',
  'FinanceBankImport',
  'FinanceLoan',
  'Supplier',
  'FinanceGuarantee',
];

const optionalInt = (name: string, value: unknown) => {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n))
    throw new BadRequestException(`${name} duhet të jetë numër i plotë`);
  return n;
};

/**
 * Always reachable (no flag check): the web asks it which Financa to show.
 * While FINANCA_V2 is off it answers {enabled:false} and nothing else.
 */
@ApiTags('Finance v2')
@Controller('finance/v2/status')
export class FinanceV2StatusController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async status(@CurrentUserId() userId: number) {
    if (!financaV2Enabled()) return { enabled: false as const };
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: financeUserSelect,
    });
    if (!user) throw new NotFoundException('Përdoruesi nuk u gjet');
    return {
      enabled: true as const,
      roles: financeRolesOf(user),
      can: financePermissionsOf(user),
    };
  }
}

/** The signed file link carries its own proof (no login, no flag). */
@ApiTags('Finance v2')
@Controller('finance/v2/documents')
export class FinanceV2FilesController {
  constructor(private readonly documents: FinanceDocumentsService) {}

  @Public()
  @Get(':id/content')
  async content(
    @Param('id', ParseIntPipe) id: number,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Query('download') download: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!this.documents.verify(id, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e dokumentit është e pavlefshme ose ka skaduar',
      );
    }
    const doc = await this.documents.content(id, download === '1');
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
}

@ApiTags('Finance v2')
@Controller('finance/v2')
@UseGuards(FinanceV2Guard)
export class FinanceV2Controller {
  constructor(
    private readonly overviewService: FinanceOverviewService,
    private readonly contracts: FinanceContractsService,
    private readonly invoices: FinanceInvoicesService,
    private readonly documents: FinanceDocumentsService,
    private readonly settings: FinanceSettingsService,
    private readonly reader: FinanceInvoiceReaderService,
  ) {}

  // ---------- Pasqyra ----------

  @Get('overview')
  overview() {
    return this.overviewService.overview();
  }

  @Get('sot')
  sot() {
    return this.overviewService.sotTasks();
  }

  // ---------- Kontratat ----------

  @Get('contracts')
  listContracts(@Query('type') type?: string) {
    return this.contracts.list(parseEnum('type', type, FinanceContractType));
  }

  @Get('contracts/missing-client')
  projectsWithoutContract() {
    return this.overviewService.projectsWithoutContract();
  }

  /** "Alarmet e kontratave": ends and guarantee expiries within the reminder days. */
  @Get('contracts/alarms')
  async contractAlarms() {
    return this.contracts.alarms(
      await this.settings.get('contract_reminder_days'),
    );
  }

  /** Every recorded guarantee (the Kontratat block shows only when any). */
  @Get('guarantees')
  async listGuarantees() {
    return this.contracts.guarantees(
      await this.settings.get('contract_reminder_days'),
    );
  }

  @Get('contracts/:id')
  getContract(@Param('id', ParseIntPipe) id: number) {
    return this.contracts.get(id);
  }

  @Get('contracts/:id/history')
  contractHistory(@Param('id', ParseIntPipe) id: number) {
    return this.contracts.history(id);
  }

  @Post('contracts')
  @FinanceCan('writeContracts')
  createContract(
    @Body() dto: CreateContractDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.contracts.create(dto, actor);
  }

  @Patch('contracts/:id')
  @FinanceCan('writeContracts')
  updateContract(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateContractDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.contracts.update(id, dto, actor);
  }

  @Put('contracts/:id/plan')
  @FinanceCan('writeContracts')
  replacePlan(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReplacePlanDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.contracts.replacePlan(id, dto.installments, actor);
  }

  @Post('contracts/:id/annexes')
  @FinanceCan('writeContracts')
  addAnnex(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateAnnexDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.contracts.addAnnex(id, dto, actor);
  }

  @Get('contracts/:id/guarantees')
  async contractGuarantees(@Param('id', ParseIntPipe) id: number) {
    return this.contracts.guarantees(
      await this.settings.get('contract_reminder_days'),
      id,
    );
  }

  @Post('contracts/:id/guarantees')
  @FinanceCan('writeContracts')
  async addGuarantee(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateGuaranteeDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.contracts.addGuarantee(
      id,
      dto,
      actor,
      await this.settings.get('contract_reminder_days'),
    );
  }

  @Post('guarantees/:id/cancel')
  @FinanceCan('writeContracts')
  async cancelGuarantee(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.contracts.cancelGuarantee(
      id,
      dto,
      actor,
      await this.settings.get('contract_reminder_days'),
    );
  }

  @Post('contracts/:id/cancel')
  @FinanceCan('writeContracts')
  cancelContract(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.contracts.cancel(id, dto, actor);
  }

  @Patch('installments/:id/expected')
  @FinanceCan('writeContracts')
  setExpected(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: InstallmentExpectedDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.contracts.setExpected(id, dto.expectedOn ?? null, actor);
  }

  /** "Shëno gati": the owner says the work for this këst is done. */
  @Post('installments/:id/ready')
  @FinanceCan('markReady')
  markReady(
    @Param('id', ParseIntPipe) id: number,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.contracts.markReady(id, actor);
  }

  /** "Faturo": the owner sends the këst to Erza (a Sot task opens). */
  @Post('installments/:id/faturo')
  @FinanceCan('faturo')
  faturo(
    @Param('id', ParseIntPipe) id: number,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.contracts.faturo(id, actor);
  }

  // ---------- Faturat e klientëve ----------

  @Get('invoices/summary')
  invoicesSummary(@Query('year') year?: string) {
    const y = optionalInt('year', year);
    return this.overviewService.clientInvoicesSummary(y ?? undefined);
  }

  @Get('invoices')
  listInvoices() {
    return this.invoices.list();
  }

  @Get('invoices/:id')
  getInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.invoices.get(id);
  }

  @Post('invoices')
  @FinanceCan('writeInvoices')
  createInvoice(
    @Body() dto: CreateSalesInvoiceDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.invoices.create(dto, actor);
  }

  @Patch('invoices/:id/prodata-no')
  @FinanceCan('writeInvoices')
  setProdataNo(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetProdataNoDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.invoices.setProdataNo(id, dto, actor);
  }

  @Post('invoices/:id/cancel')
  @FinanceCan('writeInvoices')
  cancelInvoice(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.invoices.cancel(id, dto, actor);
  }

  /** "Shëno të paguar". */
  @Post('invoices/:id/receipts')
  @FinanceCan('writeInvoices')
  markPaid(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateReceiptDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.invoices.markPaid(id, dto, actor);
  }

  @Get('receipts/loose')
  looseReceipts() {
    return this.invoices.looseReceipts();
  }

  /** "Arkëtim pa faturë". */
  @Post('receipts')
  @FinanceCan('writeInvoices')
  looseReceipt(
    @Body() dto: CreateLooseReceiptDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.invoices.looseReceipt(dto, actor);
  }

  @Post('receipts/:id/cancel')
  @FinanceCan('writeInvoices')
  cancelReceipt(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.invoices.cancelReceipt(id, dto, actor);
  }

  // ---------- Dokumentet ----------

  @Get('documents')
  listDocuments(@Query('type') type?: string) {
    return this.documents.list(parseEnum('type', type, FinanceDocumentType));
  }

  @Get('documents/missing')
  missingDocuments() {
    return this.documents.missing();
  }

  @Get('documents/for/:recordType/:recordId')
  documentsFor(
    @Param('recordType') recordType: string,
    @Param('recordId', ParseIntPipe) recordId: number,
  ) {
    if (!LINKABLE.includes(recordType))
      throw new BadRequestException('Lloji i regjistrit nuk njihet');
    return this.documents.forRecord(recordType, recordId);
  }

  @Get('documents/:id')
  getDocument(@Param('id', ParseIntPipe) id: number) {
    return this.documents.get(id);
  }

  /** Multipart: file + type, and optionally docDate, partnerId, projectId, amountCents. */
  @Post('documents')
  @FinanceCan('writeInvoices')
  @UseFilters(ProductDocumentErrorsFilter)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1, fields: 8 },
    }),
    CleanupUploadsInterceptor,
  )
  upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: Record<string, string | undefined>,
    @FinanceActor() actor: FinanceUser,
  ) {
    if (!file)
      throw new BadRequestException('Zgjidhni skedarin (fusha «file»)');
    const docDate = body.docDate || null;
    if (docDate && !DAY.test(docDate))
      throw new BadRequestException('docDate duhet të jetë yyyy-MM-dd');
    return this.documents.upload(
      file,
      {
        type: (body.type ?? 'OTHER') as FinanceDocumentType,
        docDate,
        partnerId: optionalInt('partnerId', body.partnerId),
        projectId: optionalInt('projectId', body.projectId),
        amountCents: optionalInt('amountCents', body.amountCents),
      },
      actor,
    );
  }

  /** The assistant reads an uploaded client invoice (7.1); nothing is saved. */
  @Post('documents/:id/read-invoice')
  @FinanceCan('writeInvoices')
  @HttpCode(200)
  readInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.reader.read(id);
  }

  @Post('documents/:id/links')
  @FinanceCan('writeInvoices')
  linkDocument(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { recordType?: string; recordId?: number },
    @FinanceActor() actor: FinanceUser,
  ) {
    const recordId = optionalInt('recordId', body.recordId);
    if (
      !body.recordType ||
      !LINKABLE.includes(body.recordType) ||
      recordId == null
    ) {
      throw new BadRequestException('Lloji i regjistrit nuk njihet');
    }
    return this.documents.link(id, body.recordType, recordId, actor);
  }

  @Post('documents/:id/cancel')
  @FinanceCan('writeInvoices')
  cancelDocument(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.documents.cancel(id, dto, actor);
  }

  // ---------- Cilësimet ----------

  @Get('settings')
  allSettings() {
    return this.settings.all();
  }

  /** Owners only; only known keys, each the same JSON type as its default. */
  @Patch('settings')
  @FinanceCan('changeSettings')
  async changeSettings(
    @Body() body: Record<string, unknown>,
    @FinanceActor() actor: FinanceUser,
  ) {
    const entries = Object.entries(body ?? {});
    for (const [key, value] of entries) {
      if (!(key in FINANCE_SETTING_DEFAULTS))
        throw new BadRequestException(`Cilësim i panjohur: ${key}`);
      const fallback = FINANCE_SETTING_DEFAULTS[
        key as FinanceSettingKey
      ] as unknown;
      const same =
        fallback === null
          ? value === null || Number.isInteger(value)
          : Array.isArray(fallback)
            ? Array.isArray(value)
            : typeof value === typeof fallback && value !== null;
      if (!same) throw new BadRequestException(`Vlerë e gabuar për ${key}`);
    }
    for (const [key, value] of entries) {
      await this.settings.set(
        key as FinanceSettingKey,
        value as never,
        actor.id,
      );
    }
    return this.settings.all();
  }
}
