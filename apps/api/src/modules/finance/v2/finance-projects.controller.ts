import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FinanceAssistantToolsService } from './finance-assistant-tools.service';
import { FinanceProjectsService } from './finance-projects.service';
import { FinanceUser } from './finance-v2.access';
import { FinanceActor, FinanceCan, FinanceV2Guard } from './finance-v2.guard';

// Phase 4 (spec 6.5, 8.1, 8.12, 10): what a project costs, the margin
// table, and the assistant's tools.

@ApiTags('Finance v2')
@Controller('finance/v2')
@UseGuards(FinanceV2Guard)
export class FinanceProjectsController {
  constructor(
    private readonly projects: FinanceProjectsService,
    private readonly tools: FinanceAssistantToolsService,
  ) {}

  /** "Marzha sipas projekteve" on Pasqyra. */
  @Get('projects/margins')
  margins() {
    return this.projects.margins();
  }

  /** Projektet → Paratë. Engineers: their own projects only. */
  @Get('projects/:id/money')
  @FinanceCan('viewProjectMoney')
  money(
    @Param('id', ParseIntPipe) id: number,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.projects.page(id, actor);
  }

  /** The tools this login's assistant may call. */
  @Get('assistant/tools')
  @FinanceCan('viewProjectMoney')
  assistantTools(@FinanceActor() actor: FinanceUser) {
    return this.tools.toolsFor(actor);
  }

  @Post('assistant/tools/:name')
  @FinanceCan('viewProjectMoney')
  @HttpCode(200)
  runTool(
    @Param('name') name: string,
    @Body() input: Record<string, unknown>,
    @FinanceActor() actor: FinanceUser,
  ) {
    return this.tools.run(name, input ?? {}, actor);
  }
}
