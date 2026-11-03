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
  CreateWorkerDto,
  ResetPinDto,
  SaveContractorDto,
  UpdateWorkerDto,
} from './dto/worker.dto';
import { FieldWorkersService } from './field-workers.service';

// Staff: the field workers (phone + PIN logins) and the contractors.
@ApiTags('Field: workers')
@Controller('field')
export class FieldWorkersController {
  constructor(private readonly workers: FieldWorkersService) {}

  /** List field workers */
  @Get('workers')
  findAll() {
    return this.workers.findAll();
  }

  /** Get a field worker */
  @Get('workers/:id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.workers.findOne(id);
  }

  /** Add a field worker */
  @Post('workers')
  create(@Body() dto: CreateWorkerDto) {
    return this.workers.create(dto);
  }

  /** Update a field worker */
  @Patch('workers/:id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateWorkerDto) {
    return this.workers.update(id, dto);
  }

  /** Set a new PIN for a field worker */
  @Post('workers/:id/reset-pin')
  @HttpCode(200)
  resetPin(@Param('id', ParseIntPipe) id: number, @Body() dto: ResetPinDto) {
    return this.workers.resetPin(id, dto);
  }

  /** List contractors */
  @Get('contractors')
  contractors() {
    return this.workers.contractors();
  }

  /** Add a contractor */
  @Post('contractors')
  createContractor(@Body() dto: SaveContractorDto) {
    return this.workers.createContractor(dto);
  }

  /** Update a contractor */
  @Patch('contractors/:id')
  updateContractor(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveContractorDto,
  ) {
    return this.workers.updateContractor(id, dto);
  }

  /** Delete a contractor */
  @Delete('contractors/:id')
  removeContractor(@Param('id', ParseIntPipe) id: number) {
    return this.workers.removeContractor(id);
  }
}
