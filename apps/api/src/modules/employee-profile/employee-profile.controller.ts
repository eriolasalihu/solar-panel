import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { MAX_FILE_BYTES } from '../../integrations/storage/project-files.storage';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { Public } from '../../middlewares/auth/public.decorator';
import { CleanupUploadsInterceptor } from '../../middlewares/upload/cleanup-uploads.interceptor';
import { ProductDocumentErrorsFilter } from '../../middlewares/upload/product-document-errors.filter';
import {
  CancelDto,
  CreateContractDto,
  CreateEducationDto,
  LeaveCompanyDto,
  UpdateDutiesDto,
  UpdateHeaderDto,
  UpdatePersonalDto,
  UploadDocumentDto,
} from './dto/employee-profile.dto';
import {
  EMPLOYEE_PROFILE_OFF,
  employeeProfileEnabled,
} from './employee-profile-flag';
import { EmployeeProfileService } from './employee-profile.service';
import { ProfileEditsService } from './profile-edits.service';

/** Converts form values ("40", "") as the DTOs declare (multipart sends strings). */
const BODY = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const ONE_FILE = FileInterceptor('file', {
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 16 },
});

/** Every route but /me answers 404 while EMPLOYEE_PROFILE is off (B-3). */
function on() {
  if (!employeeProfileEnabled())
    throw new NotFoundException(EMPLOYEE_PROFILE_OFF);
}

// Profili i punonjësit (docs/profili/PROFILI-SPEC.md), phase 1. Who may see
// and change what is decided in EmployeeProfileService through
// employee-profile.access.ts, never here.
@ApiTags('Employee profile')
@Controller('employee-profile')
export class EmployeeProfileController {
  constructor(
    private readonly service: EmployeeProfileService,
    private readonly edits: ProfileEditsService,
  ) {}

  /** Whether the profile is on, and the own profile's person id */
  @Get('me')
  async me(@CurrentUserId() userId: number) {
    if (!employeeProfileEnabled()) {
      return { enabled: false, employeeId: null, isOwner: false };
    }
    return { enabled: true, ...(await this.service.me(userId)) };
  }

  /** "Punonjësit ▾": everyone, to jump to another profile */
  @Get('people')
  people() {
    on();
    return this.service.people();
  }

  /** Struktura's small facts: status, and the contract's end where allowed */
  @Get('summaries')
  summaries(@CurrentUserId() userId: number) {
    on();
    return this.service.summaries(userId);
  }

  /** A signed, expiring link to a document (no login token needed) */
  @Public()
  @Get('documents/:id/content')
  async documentContent(
    @Param('id', ParseIntPipe) id: number,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    on();
    if (!this.service.verifyDocument(id, exp, sig)) {
      throw new ForbiddenException(
        'Lidhja e dokumentit është e pavlefshme ose ka skaduar',
      );
    }
    const doc = await this.service.documentContent(id);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Length', String(doc.size));
    res.setHeader('Content-Disposition', doc.disposition);
    res.setHeader('Cache-Control', 'private, no-store');
    return new StreamableFile(doc.stream);
  }

  /** Cancel a wrong document (owners), with a note */
  @Post('documents/:id/cancel')
  cancelDocument(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
  ) {
    on();
    return this.edits.cancelDocument(userId, id, dto);
  }

  /** Cancel a wrong contract or annex (owners), with a note */
  @Post('contracts/:id/cancel')
  cancelContract(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
  ) {
    on();
    return this.edits.cancelContract(userId, id, dto);
  }

  /** Cancel a wrong education row (owners), with a note */
  @Post('education/:id/cancel')
  cancelEducation(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelDto,
  ) {
    on();
    return this.edits.cancelEducation(userId, id, dto);
  }

  /** One profile, cut to what the viewer may see */
  @Get(':id')
  profile(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    on();
    return this.service.profile(userId, id);
  }

  /** "Shiko historikun" (owners) */
  @Get(':id/audit')
  audit(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    on();
    return this.service.audit(userId, id);
  }

  /** Ndrysho profilin (owners) */
  @Patch(':id')
  updateHeader(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: UpdateHeaderDto,
  ) {
    on();
    return this.edits.updateHeader(userId, id, dto);
  }

  /** "Shëno si të larguar" (owners): the profile stays */
  @Post(':id/larguar')
  leaveCompany(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LeaveCompanyDto,
  ) {
    on();
    return this.edits.leaveCompany(userId, id, dto);
  }

  /** Back to Aktiv (owners) */
  @Post(':id/aktiv')
  rejoin(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    on();
    return this.edits.rejoin(userId, id);
  }

  /** Profili personal (owners all; the employee the contact fields) */
  @Put(':id/personal')
  updatePersonal(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: UpdatePersonalDto,
  ) {
    on();
    return this.edits.updatePersonal(userId, id, dto);
  }

  /** "+ Shto" arsimi (owners) */
  @Post(':id/education')
  addEducation(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: CreateEducationDto,
  ) {
    on();
    return this.edits.addEducation(userId, id, dto);
  }

  /**
   * A new contract or annex (owners). multipart/form-data: the fields of
   * CreateContractDto and an optional "file" (PDF, image, Word; 20 MB).
   */
  @Post(':id/contracts')
  @UseFilters(ProductDocumentErrorsFilter)
  @UseInterceptors(ONE_FILE, CleanupUploadsInterceptor)
  addContract(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: CreateContractDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    on();
    return this.edits.addContract(userId, id, dto, file);
  }

  /** Përgjegjësitë, the whole list (owners) */
  @Put(':id/duties')
  updateDuties(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: UpdateDutiesDto,
  ) {
    on();
    return this.edits.updateDuties(userId, id, dto);
  }

  /** "Ngarko dokument" (owners, the employee). multipart: kind, note, "file" */
  @Post(':id/documents')
  @UseFilters(ProductDocumentErrorsFilter)
  @UseInterceptors(ONE_FILE, CleanupUploadsInterceptor)
  uploadDocument(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body(BODY) dto: UploadDocumentDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    on();
    return this.edits.uploadDocument(userId, id, dto, file);
  }
}
