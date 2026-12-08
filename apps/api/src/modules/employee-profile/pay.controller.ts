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
  CreateBonusDto,
  CreateCertificateDto,
  CreateSalaryDto,
  UpdatePayDetailsDto,
} from './dto/employee-profile.dto';
import {
  EMPLOYEE_PROFILE_OFF,
  employeeProfileEnabled,
} from './employee-profile-flag';
import { LeaveOverviewService } from './leave-overview.service';
import { CertificatesService } from './certificates.service';
import { PayService } from './pay.service';
import { ProfileAssistantToolsService } from './profile-assistant-tools.service';

const BODY = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const ONE_FILE = FileInterceptor('file', {
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 16 },
});

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function on() {
  if (!employeeProfileEnabled())
    throw new NotFoundException(EMPLOYEE_PROFILE_OFF);
}

// Phase 3: Paga dhe bonuset, certificates, the Financa endpoint and the
// assistant tools. Registered before EmployeeProfileController so the
// static paths are not read as a person's id. Rights: in the services.
@ApiTags('Employee profile · pay')
@Controller('employee-profile')
export class PayController {
  constructor(
    private readonly pay: PayService,
    private readonly certificates: CertificatesService,
    private readonly overview: LeaveOverviewService,
    private readonly tools: ProfileAssistantToolsService,
  ) {}

  /** Financa: the month's absences per person (owners, Financa) */
  @Get('finance/absences')
  financeAbsences(
    @CurrentUserId() userId: number,
    @Query('month') month?: string,
  ) {
    on();
    if (!month || !MONTH.test(month))
      throw new BadRequestException('Muaji duhet të jetë si 2026-12');
    return this.overview.financeMonth(userId, month);
  }

  /** The assistant's tools (spec 10, rule A-10) */
  @Get('assistant/tools')
  assistantTools() {
    on();
    return this.tools.toolsFor();
  }

  @Post('assistant/tools/:name')
  runTool(
    @CurrentUserId() userId: number,
    @Param('name') name: string,
    @Body() input: Record<string, unknown>,
  ) {
    on();
    return this.tools.run(userId, name, input ?? {});
  }

  @Post('salaries/:id/cancel')
  cancelSalary(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: CancelDto,
  ) {
    on();
    return this.pay.cancelSalary(userId, id, dto);
  }

  @Post('bonuses/:id/cancel')
  cancelBonus(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: CancelDto,
  ) {
    on();
    return this.pay.cancelBonus(userId, id, dto);
  }

  @Post('certificates/:id/confirm')
  confirmCertificate(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    on();
    return this.certificates.confirmCertificate(userId, id);
  }

  @Post('certificates/:id/cancel')
  cancelCertificate(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: CancelDto,
  ) {
    on();
    return this.certificates.cancelCertificate(userId, id, dto);
  }

  /** Paga dhe bonuset. Amounts only with ?show=1 ("Shfaq", rule A-4) */
  @Get(':id/pay')
  payTab(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Query('show') show?: string,
  ) {
    on();
    return this.pay.pay(userId, id, show === '1' || show === 'true');
  }

  /** + Ndrysho pagën (owners). multipart: the fields and an optional annex "file" */
  @Post(':id/salaries')
  @UseFilters(ProductDocumentErrorsFilter)
  @UseInterceptors(ONE_FILE, CleanupUploadsInterceptor)
  addSalary(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: CreateSalaryDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    on();
    return this.pay.addSalary(userId, id, dto, file);
  }

  /** + Shto bonus (owners) */
  @Post(':id/bonuses')
  addBonus(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: CreateBonusDto,
  ) {
    on();
    return this.pay.addBonus(userId, id, dto);
  }

  /** The pay method, bank account and pension (owners) */
  @Put(':id/pay/details')
  updateDetails(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: UpdatePayDetailsDto,
  ) {
    on();
    return this.pay.updateDetails(userId, id, dto);
  }

  /** + Shto certifikatë (the employee or an owner). multipart, optional "file" */
  @Post(':id/certificates')
  @UseFilters(ProductDocumentErrorsFilter)
  @UseInterceptors(ONE_FILE, CleanupUploadsInterceptor)
  addCertificate(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: CreateCertificateDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    on();
    return this.certificates.addCertificate(userId, id, dto, file);
  }
}
