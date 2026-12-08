import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DealOutcome, Prisma, StockRole } from '@prisma/client';
import { PHASE_BY_KEY } from '../../common/phases';
import { PrismaService } from '../../database/prisma.service';
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto/employee.dto';
import {
  CreateExternalPartyDto,
  UpdateExternalPartyDto,
} from './dto/external-party.dto';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto';
import { trimToNull } from '../../common/normalize';
import { employeeProfileEnabled } from '../employee-profile/employee-profile-flag';

// When someone counts as overloaded (shown as a badge + suggestion).
const OVERLOAD = {
  /** Leading this many of the 11 phases or more. */
  phasesLed: 4,
  /** Or carrying this many open tasks or more. */
  openTasks: 10,
};

@Injectable()
export class CompanyService {
  constructor(private prisma: PrismaService) {}

  // ---------- Employees ----------

  findEmployees() {
    return this.prisma.employee.findMany({
      orderBy: { createdAt: 'asc' },
      include: { roles: { select: { id: true, name: true } } },
    });
  }

  /**
   * With EMPLOYEE_PROFILE on, people are the profile's records: only owners
   * (stockRole ADMIN) add or change them (spec 9). Off: as before.
   */
  async assertMayEditPeople(userId: number) {
    if (!employeeProfileEnabled()) return;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { stockRole: true },
    });
    if (user?.stockRole !== StockRole.ADMIN) {
      throw new ForbiddenException(
        'Vetëm administratorët mund të ndryshojnë punonjësit',
      );
    }
  }

  async createEmployee(dto: CreateEmployeeDto) {
    const email = trimToNull(dto.email)?.toLowerCase() ?? null;
    if (email) await this.assertEmailFree(email);
    return this.prisma.employee.create({
      data: {
        ...dto,
        fullName: dto.fullName.trim(),
        role: dto.role.trim(),
        email,
        phone: trimToNull(dto.phone),
        responsibilities: trimToNull(dto.responsibilities),
      },
    });
  }

  async updateEmployee(id: number, dto: UpdateEmployeeDto) {
    await this.findEmployee(id);
    const email =
      dto.email === undefined
        ? undefined
        : (trimToNull(dto.email)?.toLowerCase() ?? null);
    if (email) await this.assertEmailFree(email, id);
    return this.prisma.employee.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.fullName !== undefined && { fullName: dto.fullName.trim() }),
        ...(dto.role !== undefined && { role: dto.role.trim() }),
        email,
        phone: trimToNull(dto.phone),
        responsibilities: trimToNull(dto.responsibilities),
      },
    });
  }

  async removeEmployee(id: number) {
    await this.findEmployee(id);
    // With the profile on, a person who leaves keeps the profile (rule A-8).
    if (employeeProfileEnabled()) {
      throw new ConflictException(
        'Punonjësi nuk fshihet: përdorni «Shëno si të larguar» te profili',
      );
    }
    // Roles become vacant, deals/tasks/dependencies lose their owner
    // (onDelete: SetNull); nothing else is deleted. Profile rows (contracts,
    // documents...) block it (onDelete: Restrict).
    try {
      return await this.prisma.employee.delete({ where: { id } });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2003'
      ) {
        throw new ConflictException(
          'Punonjësi ka kontrata ose dokumente në profil dhe nuk fshihet',
        );
      }
      throw e;
    }
  }

  // ---------- Roles ----------

  findRoles() {
    return this.prisma.companyRole.findMany({
      orderBy: { name: 'asc' },
      include: { employee: { select: { id: true, fullName: true } } },
    });
  }

  async createRole(dto: CreateRoleDto) {
    if (dto.employeeId != null) await this.findEmployee(dto.employeeId);
    await this.assertRoleNameFree(dto.name.trim());
    return this.prisma.companyRole.create({
      data: {
        name: dto.name.trim(),
        description: trimToNull(dto.description),
        employeeId: dto.employeeId ?? null,
      },
    });
  }

  async updateRole(id: number, dto: UpdateRoleDto) {
    await this.findRole(id);
    if (dto.employeeId != null) await this.findEmployee(dto.employeeId);
    if (dto.name !== undefined)
      await this.assertRoleNameFree(dto.name.trim(), id);
    return this.prisma.companyRole.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        description: trimToNull(dto.description),
        employeeId: dto.employeeId,
      },
    });
  }

  async removeRole(id: number) {
    await this.findRole(id);
    // Its phase duties go with it (onDelete: Cascade).
    return this.prisma.companyRole.delete({ where: { id } });
  }

  // ---------- Outside parties ----------

  findExternalParties() {
    return this.prisma.externalParty.findMany({
      orderBy: { createdAt: 'asc' },
      include: { managedBy: { select: { id: true, fullName: true } } },
    });
  }

  async createExternalParty(dto: CreateExternalPartyDto) {
    if (dto.managedById != null) await this.findEmployee(dto.managedById);
    return this.prisma.externalParty.create({
      data: {
        name: dto.name.trim(),
        description: trimToNull(dto.description),
        managedById: dto.managedById ?? null,
      },
    });
  }

  async updateExternalParty(id: number, dto: UpdateExternalPartyDto) {
    await this.findExternalParty(id);
    if (dto.managedById != null) await this.findEmployee(dto.managedById);
    return this.prisma.externalParty.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        description: trimToNull(dto.description),
        managedById: dto.managedById,
      },
    });
  }

  async removeExternalParty(id: number) {
    await this.findExternalParty(id);
    return this.prisma.externalParty.delete({ where: { id } });
  }

  // ---------- The org view ----------

  /**
   * Everything the Company structure page shows: each person with their
   * roles, what they carry (open tasks, open deals, phases they lead), their
   * duties per phase, and whether they're overloaded.
   */
  async structure() {
    const [employees, externalParties] = await Promise.all([
      this.prisma.employee.findMany({
        orderBy: { createdAt: 'asc' },
        include: {
          roles: {
            orderBy: { name: 'asc' },
            include: {
              duties: { orderBy: [{ phase: 'asc' }, { sortOrder: 'asc' }] },
            },
          },
          _count: {
            select: {
              tasks: { where: { doneAt: null } },
              managedProjects: { where: { outcome: DealOutcome.OPEN } },
            },
          },
        },
      }),
      this.findExternalParties(),
    ]);

    const people = employees.map(({ roles, _count, ...employee }) => {
      const duties = roles.flatMap((role) =>
        role.duties.map((d) => ({
          phase: d.phase,
          phaseNumber: PHASE_BY_KEY[d.phase].number,
          phaseLabel: PHASE_BY_KEY[d.phase].label,
          duty: d.duty,
          isLead: d.isLead,
          role: role.name,
        })),
      );
      duties.sort((a, b) => a.phaseNumber - b.phaseNumber);
      const phasesLed = new Set(
        duties.filter((d) => d.isLead).map((d) => d.phase),
      ).size;
      const openTasks = _count.tasks;
      const overloaded =
        phasesLed >= OVERLOAD.phasesLed || openTasks >= OVERLOAD.openTasks;

      return {
        ...employee,
        roles: roles.map((r) => ({ id: r.id, name: r.name })),
        openTasks,
        openDeals: _count.managedProjects,
        phasesLed,
        duties,
        overloaded,
        overloadReason: overloaded
          ? [
              roles.length > 1 && `mban ${roles.length} role`,
              phasesLed >= OVERLOAD.phasesLed &&
                `udhëheq ${phasesLed} nga 11 fazat`,
              openTasks >= OVERLOAD.openTasks &&
                `ka ${openTasks} detyra të hapura`,
            ]
              .filter(Boolean)
              .join(', ')
          : null,
      };
    });

    return {
      people,
      externalParties,
      roleCount: people.reduce((n, p) => n + p.roles.length, 0),
      thresholds: OVERLOAD,
    };
  }

  // ---------- helpers ----------

  private async findEmployee(id: number) {
    const employee = await this.prisma.employee.findUnique({ where: { id } });
    if (!employee) throw new NotFoundException(`Punonjësi ${id} nuk u gjet`);
    return employee;
  }

  private async findRole(id: number) {
    const role = await this.prisma.companyRole.findUnique({ where: { id } });
    if (!role) throw new NotFoundException(`Roli ${id} nuk u gjet`);
    return role;
  }

  private async findExternalParty(id: number) {
    const party = await this.prisma.externalParty.findUnique({ where: { id } });
    if (!party) throw new NotFoundException(`Pala e jashtme ${id} nuk u gjet`);
    return party;
  }

  private async assertEmailFree(email: string, exceptId?: number) {
    const taken = await this.prisma.employee.findFirst({
      where: {
        email,
        ...(exceptId !== undefined && { NOT: { id: exceptId } }),
      },
    });
    if (taken) {
      throw new ConflictException(
        `${email} përdoret tashmë nga ${taken.fullName}`,
      );
    }
  }

  private async assertRoleNameFree(name: string, exceptId?: number) {
    const taken = await this.prisma.companyRole.findFirst({
      where: {
        name: { equals: name, mode: Prisma.QueryMode.insensitive },
        ...(exceptId !== undefined && { NOT: { id: exceptId } }),
      },
    });
    if (taken)
      throw new BadRequestException(
        `Ekziston tashmë një rol me emrin "${name}"`,
      );
  }
}
