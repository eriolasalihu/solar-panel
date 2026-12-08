import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UploadedFile,
  UseFilters,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { MAX_FILE_BYTES } from '../../integrations/storage/project-files.storage';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import { ProductDocumentErrorsFilter } from '../../middlewares/upload/product-document-errors.filter';
import {
  CancelDto,
  ConfirmHolidaysDto,
  CreateAbsenceDto,
  CreateHolidayDto,
  DecideAbsenceDto,
  LeaveEntitlementDto,
  LeavePreviewDto,
} from './dto/employee-profile.dto';
import {
  EMPLOYEE_PROFILE_OFF,
  employeeProfileEnabled,
} from './employee-profile-flag';
import { HolidaysService } from './holidays.service';
import { LeaveOverviewService } from './leave-overview.service';
import { LeaveService } from './leave.service';

const BODY = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const ONE_FILE = FileInterceptor('file', {
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 16 },
});

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function on() {
  if (!employeeProfileEnabled())
    throw new NotFoundException(EMPLOYEE_PROFILE_OFF);
}

function yearOf(value: string | undefined) {
  if (value === undefined || value === '') return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 2020 || n > 2100)
    throw new BadRequestException('Viti nuk është i vlefshëm');
  return n;
}

// Pushimet dhe mungesat (spec 6, 8.4, 8.7), phase 2. Registered before
// EmployeeProfileController so "holidays" and "leave/…" are not read as
// a person's id. Rights are checked in the services.
@ApiTags('Employee profile · leave')
@Controller('employee-profile')
export class LeaveController {
  constructor(
    private readonly service: LeaveService,
    private readonly holidayList: HolidaysService,
    private readonly overview: LeaveOverviewService,
  ) {}

  /** Kosovo's public holidays of a year */
  @Get('holidays')
  holidays(@Query('year') year?: string) {
    on();
    return this.holidayList.holidays(yearOf(year) ?? new Date().getFullYear());
  }

  /** Add a holiday (owners); future absences are counted again */
  @Post('holidays')
  addHoliday(
    @CurrentUserId() userId: number,
    @Body(BODY) dto: CreateHolidayDto,
  ) {
    on();
    return this.holidayList.addHoliday(userId, dto);
  }

  /** "Konfirmo listën" of a year (owners) */
  @Post('holidays/confirm')
  confirmHolidays(
    @CurrentUserId() userId: number,
    @Body(BODY) dto: ConfirmHolidaysDto,
  ) {
    on();
    return this.holidayList.confirmHolidays(userId, dto);
  }

  /** Cancel a wrong holiday (owners) */
  @Post('holidays/:id/cancel')
  cancelHoliday(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    on();
    return this.holidayList.cancelHoliday(userId, id);
  }

  /** Pasqyra "Kërkon vendimin tënd" (owners): open requests, ending contracts */
  @Get('leave/decisions')
  decisions(@CurrentUserId() userId: number) {
    on();
    return this.overview.decisions(userId);
  }

  /** Who is away from–to (dates only): Sot and the Jep detyrë warning */
  @Get('leave/away')
  away(@Query('from') from?: string, @Query('to') to?: string) {
    on();
    if (!from || !DAY.test(from) || (to !== undefined && !DAY.test(to)))
      throw new BadRequestException(
        'Data duhet të jetë në formatin yyyy-MM-dd',
      );
    return this.overview.away(from, to ?? from);
  }

  /** Aprovo (owners) */
  @Post('absences/:id/approve')
  approve(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: DecideAbsenceDto,
  ) {
    on();
    return this.service.decide(userId, id, true, dto);
  }

  /** Refuzo (owners) */
  @Post('absences/:id/refuse')
  refuse(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: DecideAbsenceDto,
  ) {
    on();
    return this.service.decide(userId, id, false, dto);
  }

  /** Anulo, with a note: owners, or the employee before it starts */
  @Post('absences/:id/cancel')
  cancel(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: CancelDto,
  ) {
    on();
    return this.service.cancel(userId, id, dto);
  }

  /** The doctor's paper, added later. multipart: "file" */
  @Post('absences/:id/paper')
  @UseFilters(ProductDocumentErrorsFilter)
  @UseInterceptors(ONE_FILE, CleanupUploadsInterceptor)
  addPaper(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    on();
    return this.service.addPaper(userId, id, file);
  }

  /** The Pushimet tab of one person */
  @Get(':id/leave')
  leave(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Query('year') year?: string,
  ) {
    on();
    return this.service.leave(userId, id, yearOf(year));
  }

  /** The chips and the three checks, while the dialog is filled */
  @Post(':id/leave/preview')
  preview(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: LeavePreviewDto,
  ) {
    on();
    return this.service.preview(userId, id, dto);
  }

  /**
   * Shto mungesë / Kërko pushim / Jam i sëmurë. multipart: the fields of
   * CreateAbsenceDto and, for sick leave, an optional "file".
   */
  @Post(':id/absences')
  @UseFilters(ProductDocumentErrorsFilter)
  @UseInterceptors(ONE_FILE, CleanupUploadsInterceptor)
  addAbsence(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: CreateAbsenceDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    on();
    return this.service.addAbsence(userId, id, dto, file);
  }

  /** The year's days for one person (owners) */
  @Put(':id/leave/entitlement')
  setEntitlement(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: LeaveEntitlementDto,
  ) {
    on();
    return this.service.setEntitlement(userId, id, dto);
  }
}
