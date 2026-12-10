import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { TerreniFazatReadsService } from './terreni-fazat-reads.service';
import { CurrentTerreni, TerreniAccess, TerreniContext } from './terreni.guard';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Fazat dhe përgjegjësit, read models for Raporti javor, Struktura e
 * kompanisë and Takimet. Owners see everyone; the others their own.
 */
@Controller('terreni/fazat-reads')
export class TerreniFazatReadsController {
  constructor(private readonly reads: TerreniFazatReadsService) {}

  /** Late phases per person and blocked phases with the blocking need */
  @TerreniAccess('read')
  @Get('report')
  report(@CurrentTerreni() ctx: TerreniContext) {
    return this.reads.report(ctx);
  }

  /** Each person's load by week (open phases and supplies) */
  @TerreniAccess('read')
  @Get('load')
  load(@CurrentTerreni() ctx: TerreniContext) {
    return this.reads.load(ctx);
  }

  /** My open phases as bars between `from` and `to` */
  @TerreniAccess('read')
  @Get('bars')
  bars(
    @CurrentTerreni() ctx: TerreniContext,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    if ((from && !DAY.test(from)) || (to && !DAY.test(to))) {
      throw new BadRequestException('Data duhet të jetë VVVV-MM-DD.');
    }
    return this.reads.bars(ctx, from, to);
  }
}
