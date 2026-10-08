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
import {
  CreateWorkerDto,
  ResetPinDto,
  SaveContractorDto,
  UpdateWorkerDto,
} from './dto/worker.dto';
import { FieldWorkersService } from './field-workers.service';

// Staff: the field workers (phone + PIN logins) and the contractors.
@Controller('field')
export class FieldWorkersController {
  constructor(private readonly workers: FieldWorkersService) {}

  @Get('workers')
  findAll() {
    return this.workers.findAll();
  }

  @Get('workers/:id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.workers.findOne(id);
  }

  @Post('workers')
  create(@Body() dto: CreateWorkerDto) {
    return this.workers.create(dto);
  }

  @Patch('workers/:id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateWorkerDto) {
    return this.workers.update(id, dto);
  }

  @Post('workers/:id/reset-pin')
  @HttpCode(200)
  resetPin(@Param('id', ParseIntPipe) id: number, @Body() dto: ResetPinDto) {
    return this.workers.resetPin(id, dto);
  }

  @Get('contractors')
  contractors() {
    return this.workers.contractors();
  }

  @Post('contractors')
  createContractor(@Body() dto: SaveContractorDto) {
    return this.workers.createContractor(dto);
  }

  @Patch('contractors/:id')
  updateContractor(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveContractorDto,
  ) {
    return this.workers.updateContractor(id, dto);
  }

  @Delete('contractors/:id')
  removeContractor(@Param('id', ParseIntPipe) id: number) {
    return this.workers.removeContractor(id);
  }
}
