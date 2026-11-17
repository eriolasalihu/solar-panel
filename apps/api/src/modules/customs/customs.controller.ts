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
  Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { StockRoles } from '../../middlewares/auth/stock-roles.decorator';
import {
  CancelCustomsReleaseDto,
  CreateCustomsReleaseDto,
  CreateCustomsReservationDto,
  CreateCustomsShipmentDto,
  SaveCustomsDraftDto,
  SetCustomsSettingsDto,
  SetStorageCostDto,
  UpdateCustomsReservationDto,
  UpdateCustomsShipmentDto,
} from './dto/customs.dto';
import { CustomsReleasesService } from './customs-releases.service';
import { CustomsService } from './customs.service';

// "Stoku doganor": /stock/customs/…
// Every office login may read the board (@StockRoles('VIEWER'); the field
// reporter is kept out by the AuthGuard). What each one may DO is checked
// in the services against customs.permissions.ts, and answers 403.
@ApiTags('Stock: customs')
@Controller('stock/customs')
export class CustomsController {
  constructor(
    private readonly customs: CustomsService,
    private readonly releases: CustomsReleasesService,
  ) {}

  /** Everything the three screens read, with the amounts the role may see */
  @Get('board')
  @StockRoles('VIEWER')
  board(@CurrentUserId() userId: number) {
    return this.customs.board(userId);
  }

  // ---------- Shipments ----------

  /** "Shto dërgesë doganore" */
  @Post('shipments')
  @StockRoles('VIEWER')
  createShipment(
    @Body() dto: CreateCustomsShipmentDto,
    @CurrentUserId() userId: number,
  ) {
    return this.customs.createShipment(dto, userId);
  }

  /** Change a shipment (its quantity, once released from: admin + reason) */
  @Patch('shipments/:id')
  @StockRoles('VIEWER')
  updateShipment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCustomsShipmentDto,
    @CurrentUserId() userId: number,
  ) {
    return this.customs.updateShipment(id, dto, userId);
  }

  /** Storage cost per day (Financa, admin) */
  @Put('shipments/:id/storage-cost')
  @StockRoles('VIEWER')
  setStorageCost(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetStorageCostDto,
    @CurrentUserId() userId: number,
  ) {
    return this.customs.setStorageCost(id, dto, userId);
  }

  // ---------- Reservations ----------

  /** "Rezervo për projekt" */
  @Post('reservations')
  @StockRoles('VIEWER')
  createReservation(
    @Body() dto: CreateCustomsReservationDto,
    @CurrentUserId() userId: number,
  ) {
    return this.customs.createReservation(dto, userId);
  }

  @Patch('reservations/:id')
  @StockRoles('VIEWER')
  updateReservation(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCustomsReservationDto,
    @CurrentUserId() userId: number,
  ) {
    return this.customs.updateReservation(id, dto, userId);
  }

  @Delete('reservations/:id')
  @StockRoles('VIEWER')
  removeReservation(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUserId() userId: number,
  ) {
    return this.customs.removeReservation(id, userId);
  }

  // ---------- Product settings ----------

  /** Customs value, duty rate, VAT rate of a product (Financa, admin) */
  @Put('products/:productId/settings')
  @StockRoles('VIEWER')
  setSettings(
    @Param('productId', ParseIntPipe) productId: number,
    @Body() dto: SetCustomsSettingsDto,
    @CurrentUserId() userId: number,
  ) {
    return this.customs.setSettings(productId, dto, userId);
  }

  // ---------- Releases ----------

  /** Step 1: "Zhdogano dhe dërgo" (409 above "I lirë") */
  @Post('releases')
  @StockRoles('VIEWER')
  createRelease(
    @Body() dto: CreateCustomsReleaseDto,
    @CurrentUserId() userId: number,
  ) {
    return this.releases.create(dto, userId);
  }

  /** "Anulo kërkesën" */
  @Post('releases/:id/cancel')
  @StockRoles('VIEWER')
  @HttpCode(200)
  cancelRelease(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelCustomsReleaseDto,
    @CurrentUserId() userId: number,
  ) {
    return this.releases.cancel(id, dto, userId);
  }

  // ---------- Drafts ----------

  /** "Ruaj si draft" */
  @Put('draft')
  @StockRoles('VIEWER')
  saveDraft(@Body() dto: SaveCustomsDraftDto, @CurrentUserId() userId: number) {
    return this.customs.saveDraft(dto, userId);
  }

  @Delete('draft')
  @StockRoles('VIEWER')
  clearDraft(@CurrentUserId() userId: number) {
    return this.customs.clearDraft(userId);
  }
}
