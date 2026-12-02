import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { Public } from '../../middlewares/auth/public.decorator';
import { FieldWorkerAllowed } from '../../middlewares/auth/field-worker.decorator';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import { ProductDocumentErrorsFilter } from '../../middlewares/upload/product-document-errors.filter';
import {
  AddCostDto,
  CancelOfferDto,
  ClientAnswerDto,
  CreateOfferDto,
  DecideOfferDto,
  MarkSentDto,
  OfferVersionDto,
  SendOfferDto,
  OfferDocumentDto,
  SaveOfferDto,
  RecipeDto,
  SaveCostGroupsDto,
  SaveLimitsDto,
  SaveMountMatrixDto,
  SaveSpecDto,
} from './dto/ofertat.dto';
import { OfertatCatalogService } from './ofertat-catalog.service';
import { OFERTAT_OFF, ofertatEnabled } from './ofertat-flag';
import { OfertatOffersService } from './ofertat-offers.service';
import { OfertatLimitsService, RuleChange } from './ofertat-limits.service';
import { OfertatSettings } from './ofertat-limits';
import { OfertatRecipesService } from './ofertat-recipes.service';
import { OfertatWorkflowService } from './ofertat-workflow.service';
import {
  CurrentOfertat,
  OfertatAlways,
  OfertatContext,
  OfertatRoute,
} from './ofertat.guard';

const MAX_DATASHEET_BYTES = 20 * 1024 * 1024; // like the Stoku documents

// Ofertat (docs/ofertat/OFERTAT-SPEC.md), phase 1: who I am, the limits
// ("Kufijtë e rojës", both tabs), the catalogue and the recipes. Every
// route but /me answers 404 while OFERTAT_V1 is off (OfertatGuard).
@ApiTags('Ofertat')
@Controller('ofertat')
export class OfertatController {
  constructor(
    private readonly limits: OfertatLimitsService,
    private readonly catalog: OfertatCatalogService,
    private readonly recipes: OfertatRecipesService,
    private readonly offers: OfertatOffersService,
    private readonly workflow: OfertatWorkflowService,
  ) {}

  /** Get whether Ofertat is on, and my level and capabilities */
  @FieldWorkerAllowed()
  @OfertatAlways()
  @Get('me')
  me(@CurrentOfertat() ctx: OfertatContext) {
    const enabled = ofertatEnabled();
    return {
      enabled,
      access: enabled ? ctx.access : 'NONE',
      can: ctx.can,
      user: { id: ctx.user.id, fullName: ctx.user.fullName },
    };
  }

  // ---------- Kufijtë ----------

  /** Get the limits in force, the settings, cost groups, mount table and last changes */
  @OfertatRoute('viewLimits')
  @Get('kufijte')
  kufijte(@CurrentOfertat() ctx: OfertatContext) {
    return this.limits.view(ctx);
  }

  /** Save limit and setting changes with a reason (adds rows; old ones stay) */
  @OfertatRoute('viewLimits')
  @Put('kufijte')
  saveKufijte(
    @CurrentOfertat() ctx: OfertatContext,
    @Body() body: SaveLimitsDto,
  ) {
    return this.limits.save(ctx, {
      reason: body.reason,
      rules: body.rules as RuleChange[] | undefined,
      settings: body.settings as Partial<OfertatSettings> | undefined,
    });
  }

  /** Save the mandatory cost groups ("Shto grup" included) */
  @OfertatRoute('editTechnicalLimits')
  @Put('kufijte/grupet')
  saveCostGroups(
    @CurrentOfertat() ctx: OfertatContext,
    @Body() body: SaveCostGroupsDto,
  ) {
    return this.limits.saveCostGroups(ctx, body);
  }

  /** Save the mount / roof table of check C8 */
  @OfertatRoute('editTechnicalLimits')
  @Put('kufijte/montimi')
  saveMountMatrix(
    @CurrentOfertat() ctx: OfertatContext,
    @Body() body: SaveMountMatrixDto,
  ) {
    return this.limits.saveMountMatrix(ctx, body);
  }

  // ---------- Katalogu ----------

  /** Get the panels and inverters with their datasheet values, and the cost prices */
  @OfertatRoute('viewLimits')
  @Get('katalogu')
  katalogu(@CurrentOfertat() ctx: OfertatContext) {
    return this.catalog.view(ctx);
  }

  /** Save a product's datasheet values (clears its confirmation) */
  @OfertatRoute('editCatalog')
  @Put('katalogu/:productId/vlerat')
  saveSpec(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('productId', ParseIntPipe) productId: number,
    @Body() body: SaveSpecDto,
  ) {
    return this.catalog.saveSpec(ctx, productId, { ...body });
  }

  /** Confirm a product's datasheet values ("Konfirmo vlerat") */
  @OfertatRoute('editCatalog')
  @Post('katalogu/:productId/konfirmo')
  confirmSpec(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('productId', ParseIntPipe) productId: number,
  ) {
    return this.catalog.confirmSpec(ctx, productId);
  }

  /**
   * Keep a product's datasheet
   *
   * multipart/form-data: field "file" (a PDF or image, up to 20 MB). It is
   * kept among the product's documents in Stoku.
   */
  @OfertatRoute('editCatalog')
  @Post('katalogu/:productId/fleta')
  @UseFilters(ProductDocumentErrorsFilter)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_DATASHEET_BYTES, files: 1, fields: 2 },
    }),
    CleanupUploadsInterceptor,
  )
  uploadDatasheet(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('productId', ParseIntPipe) productId: number,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file)
      throw new BadRequestException('Zgjidhni skedarin (fusha «file»)');
    return this.catalog.uploadDatasheet(ctx, productId, file);
  }

  /** Add a dated unit cost for a product or a service */
  @OfertatRoute('editCatalog')
  @Post('katalogu/kostot')
  addCost(@CurrentOfertat() ctx: OfertatContext, @Body() body: AddCostDto) {
    return this.catalog.addCost(ctx, body);
  }

  /** Get a product's cost rows, newest first */
  @OfertatRoute('seeCost')
  @Get('katalogu/:productId/kostot')
  productCosts(@Param('productId', ParseIntPipe) productId: number) {
    return this.catalog.costHistory(productId, null);
  }

  /** Get a service's cost rows, newest first */
  @OfertatRoute('seeCost')
  @Get('katalogu/sherbimet/:key/kostot')
  serviceCosts(@Param('key') key: string) {
    return this.catalog.costHistory(null, key);
  }

  // ---------- Recetat ----------

  /** Get the recipes with their lines, and the choices for a new one */
  @OfertatRoute('viewLimits')
  @Get('recetat')
  recetat() {
    return this.recipes.list();
  }

  /** Add a recipe (unconfirmed) */
  @OfertatRoute('editCatalog')
  @Post('recetat')
  createRecipe(@CurrentOfertat() ctx: OfertatContext, @Body() body: RecipeDto) {
    return this.recipes.create(ctx, body);
  }

  /** Change a recipe (a confirmed one gets a new, unconfirmed copy) */
  @OfertatRoute('editCatalog')
  @Put('recetat/:id')
  updateRecipe(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: RecipeDto,
  ) {
    return this.recipes.update(ctx, id, body);
  }

  /** Confirm a recipe ("Konfirmo recetën"); it becomes the active one */
  @OfertatRoute('editCatalog')
  @Post('recetat/:id/konfirmo')
  confirmRecipe(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.recipes.confirm(ctx, id);
  }

  // ---------- Ofertat (phase 2) ----------
  // Static paths (kufijte, katalogu, recetat, e-re) are declared above or
  // before ":id", so they never read as an offer id.

  /** Get the list: cards, status counts and one row per offer, Roja on read */
  @OfertatRoute('view')
  @Get()
  list(@CurrentOfertat() ctx: OfertatContext) {
    return this.offers.list(ctx);
  }

  /** Get what "Ofertë e re" opens from: projects, recipes, past offers */
  @OfertatRoute('prepare')
  @Get('e-re')
  startOptions() {
    return this.offers.startOptions();
  }

  /** Open an offer ("Hap ofertën"): number, version 1, recipe lines, today's costs */
  @OfertatRoute('prepare')
  @Post()
  create(@CurrentOfertat() ctx: OfertatContext, @Body() body: CreateOfferDto) {
    return this.offers.create(ctx, body);
  }

  /** An offer document (public, signed link from the offer page) */
  @Public()
  @Get('dokumentet/:docId/content')
  async documentContent(
    @Param('docId', ParseIntPipe) docId: number,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!ofertatEnabled()) throw new NotFoundException(OFERTAT_OFF);
    if (!this.offers.verifyDocument(docId, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e dokumentit është e pavlefshme ose ka skaduar',
      );
    }
    const doc = await this.offers.documentContent(docId);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Length', String(doc.size));
    res.setHeader('Content-Disposition', doc.disposition);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return new StreamableFile(doc.stream);
  }

  /** Approval requests waiting on me (Sot › Pret nga ti, the morning brief) */
  @OfertatRoute('view')
  @Get('pret-nga-ti')
  waiting(@CurrentOfertat() ctx: OfertatContext) {
    return this.workflow.waitingFor(ctx.user.id);
  }

  /** Get one offer: the working page, the approval, PDF, versions, trail */
  @OfertatRoute('view')
  @Get(':id')
  async get(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const view = await this.offers.get(ctx, id);
    return { ...view, workflow: await this.workflow.panel(ctx, id) };
  }

  /** Send for approval: locks the version and asks the owners (8.6) */
  @OfertatRoute('prepare')
  @Post(':id/dergo')
  send(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SendOfferDto,
  ) {
    return this.workflow.send(ctx, id, body);
  }

  /** The owner's decision page (8.7) */
  @OfertatRoute('view')
  @Get(':id/vendimi')
  decision(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.workflow.decisionView(ctx, id);
  }

  /** Decide: approve as an exception, with a condition, or return (7.4) */
  @OfertatRoute('decide')
  @Post(':id/vendimi')
  decide(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: DecideOfferDto,
  ) {
    return this.workflow.decide(ctx, id, body);
  }

  /** "Shiko si del PDF-ja": the PDF as it would be now, not stored */
  @OfertatRoute('view')
  @Get(':id/pdf-preview')
  async previewPdf(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { pdf, name } = await this.workflow.previewPdf(ctx, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${name}"`);
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(pdf);
  }

  /** "Krijo ofertën PDF": locks the version and stores the file (8.9) */
  @OfertatRoute('createPdf')
  @Post(':id/pdf')
  createPdf(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: OfferVersionDto,
  ) {
    return this.workflow.createPdf(ctx, id, body);
  }

  /** "Dërgo klientit": record to whom and when (8.9) */
  @OfertatRoute('createPdf')
  @Post(':id/derguar')
  markSent(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: MarkSentDto,
  ) {
    return this.workflow.markSent(ctx, id, body);
  }

  /** The client's answer (7.6) */
  @OfertatRoute('prepare')
  @Post(':id/pergjigjja')
  answer(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ClientAnswerDto,
  ) {
    return this.workflow.answer(ctx, id, body);
  }

  /** "Version i ri" / "Dërgo përsëri" (7.2, 7.5) */
  @OfertatRoute('prepare')
  @Post(':id/version-i-ri')
  newVersion(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: OfferVersionDto,
  ) {
    return this.workflow.newVersion(ctx, id, body);
  }

  /** Cancel with a note (A-14) */
  @OfertatRoute('prepare')
  @Post(':id/anulo')
  cancel(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CancelOfferDto,
  ) {
    return this.workflow.cancel(ctx, id, body);
  }

  /** The accepted offer's budget by cost group, plan and lines (section 10) */
  @OfertatRoute('seeCost')
  @Get(':id/buxheti')
  budget(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.workflow.budget(ctx, id);
  }

  /** Autosave the draft of the current, unlocked version */
  @OfertatRoute('prepare')
  @Put(':id')
  save(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SaveOfferDto,
  ) {
    return this.offers.save(ctx, id, body);
  }

  /**
   * Keep a document on an offer (statics report, grid consent, soil study)
   *
   * multipart/form-data: field "file" (PDF, image, Word, Excel, up to 20 MB)
   * and field "kind".
   */
  @OfertatRoute('prepare')
  @Post(':id/dokumentet')
  @UseFilters(ProductDocumentErrorsFilter)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_DATASHEET_BYTES, files: 1, fields: 2 },
    }),
    CleanupUploadsInterceptor,
  )
  uploadDocument(
    @CurrentOfertat() ctx: OfertatContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: OfferDocumentDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file)
      throw new BadRequestException('Zgjidhni skedarin (fusha «file»)');
    return this.offers.uploadDocument(ctx, id, body.kind, file);
  }
}
