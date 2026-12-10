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
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  ChangeRequestDto,
  CustomPhaseDto,
  DecideDto,
  FazaPatchDto,
  NeedCreateDto,
  NeedPatchDto,
  OrderDto,
  PlanStartDto,
  QuickAssignDto,
} from './dto/fazat.dto';
import { TerreniFazatService } from './terreni-fazat.service';
import {
  CurrentTerreni,
  TerreniSelfAccess,
  TerreniContext,
} from './terreni.guard';

// Fazat dhe përgjegjësit (blueprint v1): the plan of a project's phases,
// who holds each, its dates and its needs. Owners change the plan; the
// responsible says "E pashë" and adds needs; a need's provider moves it.
@ApiTags('Terreni: fazat dhe përgjegjësit')
@Controller('terreni')
export class TerreniFazatController {
  constructor(private readonly fazat: TerreniFazatService) {}

  /** My phases and my supplies, across every project */
  @TerreniSelfAccess()
  @Get('fazat/me')
  mine(@CurrentTerreni() ctx: TerreniContext) {
    return this.fazat.mine(ctx);
  }

  /** The plan of one project: every phase with its person, dates and needs */
  @TerreniSelfAccess()
  @Get('projects/:projectId/fazat')
  plan(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.plan(projectId, ctx);
  }

  /** What a need can follow: transport requests, customs releases, files */
  @TerreniSelfAccess()
  @Get('projects/:projectId/fazat/sources')
  sources(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.sources(projectId, ctx);
  }

  /** "+ Shto fazë": an own phase in this project (owners) */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/custom')
  addCustom(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: CustomPhaseDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.addCustom(projectId, dto, ctx);
  }

  /** The owner's order of the phases */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/order')
  @HttpCode(200)
  order(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: OrderDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.order(projectId, dto, ctx);
  }

  /** "Mbyll fazën" for an own phase */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/:code/close')
  @HttpCode(200)
  closeCustom(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.closeCustom(projectId, code, ctx);
  }

  /** Remove an own phase that has not started (owners) */
  @TerreniSelfAccess()
  @Delete('projects/:projectId/fazat/:code')
  deleteCustom(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.deleteCustom(projectId, code, ctx);
  }

  /** Set a phase's responsible, helper or dates (owners) */
  @TerreniSelfAccess()
  @Patch('projects/:projectId/fazat/:code')
  patch(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @Body() dto: FazaPatchDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.patchPhase(projectId, code, dto, ctx);
  }

  /** "E pashë": the responsible has seen the phase */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/:code/seen')
  @HttpCode(200)
  seen(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.seen(projectId, code, ctx);
  }

  /** Add a need to a phase (owners, the responsible) */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/:code/needs')
  addNeed(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @Body() dto: NeedCreateDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.addNeed(projectId, code, dto, ctx);
  }

  /** Change a need: its state and expected date, or (owners) all of it */
  @TerreniSelfAccess()
  @Patch('fazat/needs/:id')
  patchNeed(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: NeedPatchDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.patchNeed(id, dto, ctx);
  }

  /** Remove a need (owners, or who added it) */
  @TerreniSelfAccess()
  @Delete('fazat/needs/:id')
  deleteNeed(
    @Param('id', ParseIntPipe) id: number,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.deleteNeed(id, ctx);
  }

  /** Start or re-date the plan from "Fillimi i projektit" (owners) */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/start')
  @HttpCode(200)
  start(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: PlanStartDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.start(projectId, dto, ctx);
  }

  /** "Cakto shpejt": one person for a kind of work (owners) */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/quick')
  @HttpCode(200)
  quick(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Body() dto: QuickAssignDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.quickAssign(projectId, dto, ctx);
  }

  /** "Krijo projektin dhe njofto ekipin": send the plan (owners) */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/send')
  @HttpCode(200)
  send(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.send(projectId, ctx);
  }

  /** Confirm the estimated dates once the contract is signed (owners) */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/confirm-dates')
  @HttpCode(200)
  confirmDates(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.confirmDates(projectId, ctx);
  }

  /** "E pashë" for all my phases of a project */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/seen-all')
  @HttpCode(200)
  seenAll(
    @Param('projectId', ParseIntPipe) projectId: number,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.seenAll(projectId, ctx);
  }

  /** "Nis fazën": start a ready phase on its start day */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/:code/start')
  @HttpCode(200)
  startPhase(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.startPhase(projectId, code, ctx);
  }

  /** "Kërko ndryshim afati" / "Ia kaloj dikujt" (the responsible) */
  @TerreniSelfAccess()
  @Post('projects/:projectId/fazat/:code/requests')
  requestChange(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('code') code: string,
    @Body() dto: ChangeRequestDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.requestChange(projectId, code, dto, ctx);
  }

  /** Approve or refuse a change request (owners) */
  @TerreniSelfAccess()
  @Post('fazat/requests/:id/decide')
  @HttpCode(200)
  decide(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DecideDto,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.decide(id, dto, ctx);
  }

  /** Take back my open change request */
  @TerreniSelfAccess()
  @Delete('fazat/requests/:id')
  withdraw(
    @Param('id', ParseIntPipe) id: number,
    @CurrentTerreni() ctx: TerreniContext,
  ) {
    return this.fazat.withdraw(id, ctx);
  }
}
