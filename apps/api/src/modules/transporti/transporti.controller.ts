import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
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
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { TransportPhotoKind } from '@prisma/client';
import { Response } from 'express';
import { Public } from '../../middlewares/auth/public.decorator';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import {
  AddToRequestDto,
  BounceDto,
  ClaimCloseDto,
  CloseDto,
  CreateRequestDto,
  DepotTripDto,
  LoadDto,
  MatchBillDto,
  PackingDto,
  PlanDto,
  ReadyDto,
  ReasonDto,
  ReceiveDto,
  RescheduleDto,
  ReturnDto,
  ReturnReceiveDto,
  SettleMissingDto,
  SiteProfileDto,
  VehicleDto,
} from './dto/transporti.dto';
import { TRANSPORTI_OFF, transportiEnabled } from './transporti-flag';
import { TransportiBoardService } from './transporti-board.service';
import { TransportiPlacesService } from './transporti-places.service';
import { TransportiWatchService } from './transporti-watch.service';
import { TransportiFollowService } from './transporti-follow.service';
import { TransportiPhotoErrorsFilter } from './transporti-photo-errors.filter';
import {
  MAX_TRIP_PHOTO_BYTES,
  TransportiPhotosService,
} from './transporti-photos.service';
import {
  CurrentTransporti,
  TransportiAlways,
  TransportiContext,
  TransportiField,
  TransportiGuard,
} from './transporti.guard';
import { TransportiService } from './transporti.service';

// Transporti (docs/transporti and the design boards): the project's tab,
// Besi's board and vehicles, the request and the plan, the two phone
// screens with photos and signatures, returns, closing and claims. Every
// route but /me answers 404 while TRANSPORTI_V1 is off (TransportiGuard).
// Static paths come before ":id".
@ApiTags('Transporti')
@UseGuards(TransportiGuard)
@Controller('transporti')
export class TransportiController {
  constructor(
    private readonly transporti: TransportiService,
    private readonly board: TransportiBoardService,
    private readonly photos: TransportiPhotosService,
    private readonly follow: TransportiFollowService,
    private readonly places: TransportiPlacesService,
    private readonly watch: TransportiWatchService,
  ) {}

  /** Get whether Transporti is on, and what I may do */
  @TransportiAlways()
  @TransportiField()
  @Get('me')
  me(@CurrentTransporti() ctx: TransportiContext) {
    const enabled = transportiEnabled();
    void this.watch.catchUp();
    return {
      enabled: enabled && (ctx.can.view || ctx.can.receiveOwn),
      can: ctx.can,
      user: { id: ctx.user.id, fullName: ctx.user.fullName },
    };
  }

  /** Get "Ngarko sot", "Prano sot" and the requests without a plan */
  @TransportiField()
  @Get('sot')
  async sot(@CurrentTransporti() ctx: TransportiContext) {
    await this.watch.catchUp();
    return this.transporti.today(ctx);
  }

  /** Get Besi's board (Stoku → Transporti) */
  @Get('tabela')
  async boardView(@CurrentTransporti() ctx: TransportiContext) {
    await this.watch.catchUp();
    return this.board.board(ctx);
  }

  /** Get «Automjetet» (?te-gjitha=1 with the retired ones) */
  @Get('automjetet')
  vehicles(
    @CurrentTransporti() ctx: TransportiContext,
    @Query('te-gjitha') all?: string,
  ) {
    return this.board.vehicles(ctx, all === '1');
  }

  /** Add a vehicle */
  @Post('automjetet')
  addVehicle(
    @CurrentTransporti() ctx: TransportiContext,
    @Body() body: VehicleDto,
  ) {
    return this.board.saveVehicle(ctx, null, body);
  }

  /** Change a vehicle (or retire it: active false) */
  @Put('automjetet/:vehicleId')
  saveVehicle(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('vehicleId', ParseIntPipe) vehicleId: number,
    @Body() body: VehicleDto,
  ) {
    return this.board.saveVehicle(ctx, vehicleId, body);
  }

  /** Get «Kërkon vendimin tënd»: held, bounced, late, damaged, missing, extras */
  @Get('vendimet')
  decisions(@CurrentTransporti() ctx: TransportiContext) {
    return this.follow.decisions(ctx);
  }

  /** Get the carriers: Furnitorët of type "transport & shpedicion" */
  @Get('transportuesit')
  carriers(@CurrentTransporti() ctx: TransportiContext) {
    return this.follow.carriers(ctx);
  }

  /** Get the carriers' bills and the closed trips still without one (Erza) */
  @Get('faturat')
  bills(@CurrentTransporti() ctx: TransportiContext) {
    return this.follow.bills(ctx);
  }

  /** Match closed trips to a carrier's bill */
  @HttpCode(200)
  @Post('faturat/perputh')
  matchBill(
    @CurrentTransporti() ctx: TransportiContext,
    @Body() body: MatchBillDto,
  ) {
    return this.follow.matchBill(ctx, body);
  }

  /** Take a trip off its bill */
  @HttpCode(200)
  @Post('faturat/hiq/:transportId')
  unmatchBill(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('transportId', ParseIntPipe) transportId: number,
  ) {
    return this.follow.unmatchBill(ctx, transportId);
  }

  /** Get where every piece of a product is: Doganor, Depo, Në rrugë, Në objekt, Dëmtuar */
  @Get('vendet/:productId')
  productPlaces(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('productId', ParseIntPipe) productId: number,
  ) {
    return this.places.places(ctx, productId);
  }

  /** Get the Transporti request and trip of a customs release (ZHD-…) */
  @Get('dogana/:number')
  customsLink(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('number') number: string,
  ) {
    return this.places.customsLink(ctx, number);
  }

  /** Get what a depot trip can come from (Furnitorët, releases, depots, products) */
  @Get('depo/opsionet')
  depotOptions(@CurrentTransporti() ctx: TransportiContext) {
    return this.follow.depotOptions(ctx);
  }

  /** Plan a depot trip: into the depot, or between two depots */
  @Post('depo')
  depotTrip(
    @CurrentTransporti() ctx: TransportiContext,
    @Body() body: DepotTripDto,
  ) {
    return this.follow.createDepotTrip(ctx, body);
  }

  /** Settle pieces that did not arrive: they came later, or they are lost */
  @HttpCode(200)
  @Post('rreshtat/:lineId/mungesa')
  settleMissing(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('lineId', ParseIntPipe) lineId: number,
    @Body() body: SettleMissingDto,
  ) {
    return this.follow.settleMissing(ctx, lineId, body);
  }

  /** Get the projects «Kërkesë e re» may ask for */
  @Get('projektet')
  projects(
    @CurrentTransporti() ctx: TransportiContext,
    @Query('q') q?: string,
  ) {
    return this.board.projects(ctx, q);
  }

  // ---------- A project ----------

  /** Get a project's tab "Transporti" */
  @Get('projects/:projectId')
  project(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('projectId', ParseIntPipe) projectId: number,
  ) {
    return this.transporti.projectTab(ctx, projectId);
  }

  /** Get each Terreni phase's material: on site, on the road, asked or not */
  @TransportiField()
  @Get('projects/:projectId/fazat')
  phases(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('projectId', ParseIntPipe) projectId: number,
  ) {
    return this.follow.phaseMaterial(ctx, projectId);
  }

  /** Get what the «Kërko transport» page offers (products, phases, customs, vehicles); a field reporter: the own project, for «Kthe material» */
  @TransportiField()
  @Get('projects/:projectId/katalogu')
  catalog(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('projectId', ParseIntPipe) projectId: number,
  ) {
    return this.transporti.catalog(ctx, projectId);
  }

  /** Save "Objekti: si pranohet materiali" */
  @Put('projects/:projectId/objekti')
  saveSite(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() body: SiteProfileDto,
  ) {
    return this.transporti.saveSite(ctx, projectId, body);
  }

  /** Send a request ("Kërko transport"); reserves the stock */
  @Post('projects/:projectId/kerkesat')
  ask(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() body: CreateRequestDto,
  ) {
    return this.transporti.ask(ctx, projectId, body);
  }

  /** «Kthe material»: leftovers or broken pieces back to a depot (also the field reporter, own project) */
  @TransportiField()
  @Post('projects/:projectId/kthim')
  askReturn(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() body: ReturnDto,
  ) {
    return this.transporti.askReturn(ctx, projectId, body);
  }

  // ---------- Requests ----------

  /** Get one request with a vehicle proposal, to plan it */
  @Get('kerkesat/:id')
  request(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.transporti.requestForPlan(ctx, id);
  }

  /** Cancel a request that waits for its plan; frees the stock */
  @HttpCode(200)
  @Post('kerkesat/:id/anulo')
  cancelRequest(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ReasonDto,
  ) {
    return this.transporti.cancelRequest(ctx, id, body.reason);
  }

  /** Add pieces of a product to a request that waits for its plan */
  @HttpCode(200)
  @Post('kerkesat/:id/shto')
  addToRequest(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: AddToRequestDto,
  ) {
    return this.transporti.addToRequest(ctx, id, body);
  }

  /** «Bashko kthimin»: a return rides on a trip already planned to its site */
  @HttpCode(200)
  @Post('kerkesat/:id/bashko/:transportId')
  join(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Param('transportId', ParseIntPipe) transportId: number,
  ) {
    return this.transporti.joinTrip(ctx, id, transportId);
  }

  /** Plan requests onto one trip (vehicle, day, hour); writes the fletëdërgesa number */
  @Post('planifiko')
  plan(@CurrentTransporti() ctx: TransportiContext, @Body() body: PlanDto) {
    return this.transporti.plan(ctx, body);
  }

  // ---------- Photos ----------

  /** Remove a photo (who took it, or a planner) */
  @TransportiField()
  @Delete('foto/:photoId')
  removePhoto(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('photoId', ParseIntPipe) photoId: number,
  ) {
    return this.photos.remove(ctx, photoId);
  }

  // ---------- Trips ----------

  /** Get one trip (the loading and receiving screens) */
  @TransportiField()
  @Get(':id')
  trip(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.transporti.trip(ctx, id);
  }

  /** "Gati për pranim": the site is ready (the day before) */
  @TransportiField()
  @HttpCode(200)
  @Post(':id/gati')
  ready(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ReadyDto,
  ) {
    return this.transporti.ready(ctx, id, body);
  }

  /** "U ngarkua": the stock leaves the depot. A field worker loads only
   * the own site's return (the service checks it). */
  @TransportiField()
  @HttpCode(200)
  @Post(':id/ngarko')
  load(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: LoadDto,
  ) {
    return this.transporti.load(ctx, id, body);
  }

  /** "U pranua": counted and signed on site, with any damage or shortage */
  @TransportiField()
  @HttpCode(200)
  @Post(':id/prano')
  receive(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ReceiveDto,
  ) {
    return this.transporti.receive(ctx, id, body);
  }

  /** «Kthimi u pranua në depo»: a return that rode on a delivery, counted in */
  @HttpCode(200)
  @Post(':id/kthimi')
  receiveReturn(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ReturnReceiveDto,
  ) {
    return this.transporti.receiveReturn(ctx, id, body);
  }

  /** Close the trip: the final price, and any extra with its reason */
  @HttpCode(200)
  @Post(':id/mbyll')
  close(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CloseDto,
  ) {
    return this.transporti.close(ctx, id, body);
  }

  /** The carrier's claim is settled */
  @HttpCode(200)
  @Post(':id/ankesa/mbyll')
  closeClaim(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ClaimCloseDto,
  ) {
    return this.transporti.closeClaim(ctx, id, body.resolution);
  }

  /**
   * Add a photo to a trip
   *
   * multipart/form-data: photo (one image, JPG/PNG/WEBP/HEIC by content, up
   * to 15 MB), kind (NGARKESA, RRIPAT at the depot; PALETA, PANELET, KTHIM
   * on site).
   */
  @TransportiField()
  @Post(':id/foto')
  @UseFilters(TransportiPhotoErrorsFilter)
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: MAX_TRIP_PHOTO_BYTES, files: 1, fields: 3 },
    }),
    CleanupUploadsInterceptor,
  )
  async addPhoto(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body('kind') kind: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (
      !Object.values(TransportPhotoKind).includes(kind as TransportPhotoKind)
    ) {
      throw new BadRequestException('Lloji i fotos nuk njihet.');
    }
    return this.photos.upload(ctx, id, kind as TransportPhotoKind, file);
  }

  /**
   * Add the photo of what goes back to a return request («Kthe material»)
   *
   * multipart/form-data: photo (one image, up to 15 MB). It moves to the
   * trip when the request is planned.
   */
  @TransportiField()
  @Post('kerkesat/:id/foto')
  @UseFilters(TransportiPhotoErrorsFilter)
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: MAX_TRIP_PHOTO_BYTES, files: 1, fields: 2 },
    }),
    CleanupUploadsInterceptor,
  )
  addRequestPhoto(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.photos.uploadForRequest(ctx, id, file);
  }

  /** «E kthyer»: the truck got there and could not unload */
  @TransportiField()
  @HttpCode(200)
  @Post(':id/kthyer')
  bounce(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: BounceDto,
  ) {
    return this.follow.bounce(ctx, id, body);
  }

  /** Another day for a held, planned or bounced trip (Besi) */
  @HttpCode(200)
  @Post(':id/dite')
  reschedule(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: RescheduleDto,
  ) {
    return this.follow.reschedule(ctx, id, body);
  }

  /** Cancel a trip before loading; its requests wait for a new plan */
  @HttpCode(200)
  @Post(':id/anulo')
  cancelTrip(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ReasonDto,
  ) {
    return this.transporti.cancelTrip(ctx, id, body.reason);
  }

  // ---------- Catalogue ----------

  /** Set a product's packing (pieces per pallet, pallet weight, stackable) */
  @Put('paketimi/:productId')
  packing(
    @CurrentTransporti() ctx: TransportiContext,
    @Param('productId', ParseIntPipe) productId: number,
    @Body() body: PackingDto,
  ) {
    return this.transporti.setPacking(ctx, productId, body);
  }
}

/**
 * A trip photo itself. Public, because <img src> can't send the login
 * token; the link (photos[].url) carries a signature. 404 with the flag off.
 */
@ApiTags('Transporti')
@Controller('transporti/foto')
export class TransportiPhotoContentController {
  constructor(private readonly photos: TransportiPhotosService) {}

  /** Download a trip photo */
  @Public()
  @Get(':photoId/content')
  async content(
    @Param('photoId', ParseIntPipe) photoId: number,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!transportiEnabled()) throw new NotFoundException(TRANSPORTI_OFF);
    if (!this.photos.verify(photoId, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e fotos është e pavlefshme ose ka skaduar',
      );
    }
    const photo = await this.photos.content(photoId);
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    });
    return new StreamableFile(photo.stream, {
      type: photo.mimeType,
      disposition: 'inline',
      length: photo.size,
    });
  }
}
