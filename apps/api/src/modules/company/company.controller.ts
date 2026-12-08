import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUserId } from '../../middlewares/auth/current-user.decorator';
import { CompanyService } from './company.service';
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto/employee.dto';
import {
  CreateExternalPartyDto,
  UpdateExternalPartyDto,
} from './dto/external-party.dto';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto';

// People, roles and outside parties: /employees, /roles, /external-parties,
// plus /company/structure for the org page.
@ApiTags('Company')
@Controller()
export class CompanyController {
  constructor(private readonly company: CompanyService) {}

  /** Get the company structure */
  @Get('company/structure')
  structure() {
    return this.company.structure();
  }

  /**
   * List employees
   *
   * Employees
   */
  @Get('employees')
  findEmployees() {
    return this.company.findEmployees();
  }

  /** Add an employee */
  @Post('employees')
  async createEmployee(
    @CurrentUserId() userId: number,
    @Body() dto: CreateEmployeeDto,
  ) {
    await this.company.assertMayEditPeople(userId);
    return this.company.createEmployee(dto);
  }

  /** Update an employee */
  @Patch('employees/:id')
  async updateEmployee(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEmployeeDto,
  ) {
    await this.company.assertMayEditPeople(userId);
    return this.company.updateEmployee(id, dto);
  }

  /** Delete an employee */
  @Delete('employees/:id')
  async removeEmployee(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.company.assertMayEditPeople(userId);
    return this.company.removeEmployee(id);
  }

  /**
   * List company roles
   *
   * Roles
   */
  @Get('roles')
  findRoles() {
    return this.company.findRoles();
  }

  /** Add a company role */
  @Post('roles')
  createRole(@Body() dto: CreateRoleDto) {
    return this.company.createRole(dto);
  }

  /** Update a company role */
  @Patch('roles/:id')
  updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.company.updateRole(id, dto);
  }

  /** Delete a company role */
  @Delete('roles/:id')
  removeRole(@Param('id', ParseIntPipe) id: number) {
    return this.company.removeRole(id);
  }

  /**
   * List outside parties
   *
   * Outside parties
   */
  @Get('external-parties')
  findExternalParties() {
    return this.company.findExternalParties();
  }

  /** Add an outside party */
  @Post('external-parties')
  createExternalParty(@Body() dto: CreateExternalPartyDto) {
    return this.company.createExternalParty(dto);
  }

  /** Update an outside party */
  @Patch('external-parties/:id')
  updateExternalParty(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateExternalPartyDto,
  ) {
    return this.company.updateExternalParty(id, dto);
  }

  /** Delete an outside party */
  @Delete('external-parties/:id')
  removeExternalParty(@Param('id', ParseIntPipe) id: number) {
    return this.company.removeExternalParty(id);
  }
}
