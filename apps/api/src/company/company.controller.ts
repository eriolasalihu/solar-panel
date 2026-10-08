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
import { CompanyService } from './company.service';
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto/employee.dto';
import {
  CreateExternalPartyDto,
  UpdateExternalPartyDto,
} from './dto/external-party.dto';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto';

// People, roles and outside parties: /employees, /roles, /external-parties,
// plus /company/structure for the org page.
@Controller()
export class CompanyController {
  constructor(private readonly company: CompanyService) {}

  @Get('company/structure')
  structure() {
    return this.company.structure();
  }

  // Employees
  @Get('employees')
  findEmployees() {
    return this.company.findEmployees();
  }

  @Post('employees')
  createEmployee(@Body() dto: CreateEmployeeDto) {
    return this.company.createEmployee(dto);
  }

  @Patch('employees/:id')
  updateEmployee(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEmployeeDto,
  ) {
    return this.company.updateEmployee(id, dto);
  }

  @Delete('employees/:id')
  removeEmployee(@Param('id', ParseIntPipe) id: number) {
    return this.company.removeEmployee(id);
  }

  // Roles
  @Get('roles')
  findRoles() {
    return this.company.findRoles();
  }

  @Post('roles')
  createRole(@Body() dto: CreateRoleDto) {
    return this.company.createRole(dto);
  }

  @Patch('roles/:id')
  updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.company.updateRole(id, dto);
  }

  @Delete('roles/:id')
  removeRole(@Param('id', ParseIntPipe) id: number) {
    return this.company.removeRole(id);
  }

  // Outside parties
  @Get('external-parties')
  findExternalParties() {
    return this.company.findExternalParties();
  }

  @Post('external-parties')
  createExternalParty(@Body() dto: CreateExternalPartyDto) {
    return this.company.createExternalParty(dto);
  }

  @Patch('external-parties/:id')
  updateExternalParty(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateExternalPartyDto,
  ) {
    return this.company.updateExternalParty(id, dto);
  }

  @Delete('external-parties/:id')
  removeExternalParty(@Param('id', ParseIntPipe) id: number) {
    return this.company.removeExternalParty(id);
  }
}
