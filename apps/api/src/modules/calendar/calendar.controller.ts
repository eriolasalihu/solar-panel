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
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { CalendarService } from './calendar.service';
import {
  CreateCalendarEntryDto,
  UpdateCalendarEntryDto,
} from './dto/entry.dto';

// The company calendar ("Takimet"). Every logged-in staff user sees it and may
// add, change or remove its entries (field workers are kept out by the
// AuthGuard).
@ApiTags('Calendar')
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  /**
   * List calendar entries in a date range
   *
   * GET /calendar?from=2026-10-01&to=2026-10-31 (both days included)
   */
  @Get()
  findRange(@Query('from') from?: string, @Query('to') to?: string) {
    return this.calendar.findRange(from, to);
  }

  /** Add a calendar entry */
  @Post('entries')
  createEntry(
    @Body() dto: CreateCalendarEntryDto,
    @CurrentUserId() userId: number,
  ) {
    return this.calendar.createEntry(dto, userId);
  }

  /** Update a calendar entry */
  @Patch('entries/:id')
  updateEntry(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCalendarEntryDto,
  ) {
    return this.calendar.updateEntry(id, dto);
  }

  /** Delete a calendar entry */
  @Delete('entries/:id')
  @HttpCode(204)
  removeEntry(@Param('id', ParseIntPipe) id: number) {
    return this.calendar.removeEntry(id);
  }
}
