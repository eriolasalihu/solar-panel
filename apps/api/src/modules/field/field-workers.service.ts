import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { assertConfirmed } from '../../common/confirm';
import { Prisma, StockRole, UserKind } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'crypto';
import { SALT_ROUNDS } from '../auth/auth.service';
import { PrismaService } from '../../database/prisma.service';
import {
  CreateWorkerDto,
  ResetPinDto,
  SaveContractorDto,
  UpdateWorkerDto,
} from './dto/worker.dto';
import { FieldEventsService } from './field-events.service';
import { normalizePhone } from './field-progress';

// Never selects pinHash / passwordHash.
const workerSelect = {
  id: true,
  fullName: true,
  phone: true,
  active: true,
  lockedUntil: true,
  createdAt: true,
  contractor: { select: { id: true, name: true } },
  fieldAssignments: {
    orderBy: { createdAt: 'asc' },
    select: { project: { select: { id: true, title: true, code: true } } },
  },
} satisfies Prisma.UserSelect;

type WorkerRow = Prisma.UserGetPayload<{ select: typeof workerSelect }>;

const PHONE_MESSAGE =
  'Numri i telefonit nuk është i vlefshëm (p.sh. 044 111 222 ose +383 44 111 222)';

// The subcontractor's site foremen (field workers: phone + PIN) and the
// contractors. Staff only (the AuthGuard keeps field workers out).
@Injectable()
export class FieldWorkersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: FieldEventsService,
  ) {}

  // ---------- Workers ----------

  async findAll() {
    const rows = await this.prisma.user.findMany({
      where: { kind: UserKind.FIELD_WORKER },
      orderBy: [{ active: 'desc' }, { fullName: 'asc' }, { id: 'asc' }],
      select: workerSelect,
    });
    const last = await this.prisma.fieldReport.groupBy({
      by: ['submittedById'],
      where: { submittedById: { in: rows.map((r) => r.id) } },
      _max: { createdAt: true },
    });
    const lastBy = new Map(
      last.map((l) => [l.submittedById, l._max.createdAt]),
    );
    return rows.map((r) => this.view(r, lastBy.get(r.id) ?? null));
  }

  async findOne(id: number) {
    return this.view(await this.get(id), await this.lastReportAt(id));
  }

  async create(dto: CreateWorkerDto) {
    const fullName = (dto.fullName ?? dto.name ?? '').trim();
    if (fullName.length < 2)
      throw new BadRequestException('Shkruani emrin e punëtorit');
    const phone = this.phone(dto.phone);
    await this.assertPhoneFree(phone);
    await this.assertContractor(dto.contractorId);
    const projectIds = await this.assertProjects(dto.projectIds);

    const user = await this.prisma.user.create({
      data: {
        kind: UserKind.FIELD_WORKER,
        fullName,
        phone,
        // A login needs an email and a password; a field worker has neither
        // (unique placeholder, a hash nobody knows: email login is refused).
        email: `terren-${randomUUID()}@field.invalid`,
        passwordHash: await bcrypt.hash(
          randomBytes(32).toString('hex'),
          SALT_ROUNDS,
        ),
        pinHash: await bcrypt.hash(dto.pin, SALT_ROUNDS),
        contractorId: dto.contractorId ?? null,
        active: dto.active ?? true,
        stockRole: StockRole.VIEWER,
        fieldAssignments: projectIds.length
          ? { create: projectIds.map((projectId) => ({ projectId })) }
          : undefined,
      },
      select: { id: true },
    });
    for (const projectId of projectIds)
      this.events.emit({ type: 'plan.updated', projectId });
    return this.findOne(user.id);
  }

  async update(id: number, dto: UpdateWorkerDto) {
    const before = await this.get(id);
    // Deactivating logs the worker out of the app: needs the confirmation.
    if (dto.active === false && before.active) assertConfirmed(dto.confirm);
    const name = dto.fullName ?? dto.name;
    const fullName = name === undefined ? undefined : name.trim();
    if (fullName !== undefined && fullName.length < 2) {
      throw new BadRequestException('Shkruani emrin e punëtorit');
    }
    const phone = dto.phone === undefined ? undefined : this.phone(dto.phone);
    if (phone !== undefined && phone !== before.phone)
      await this.assertPhoneFree(phone, id);
    await this.assertContractor(dto.contractorId);
    const projectIds =
      dto.projectIds === undefined
        ? undefined
        : await this.assertProjects(dto.projectIds);

    const touched = new Set(before.fieldAssignments.map((a) => a.project.id));
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          fullName,
          phone,
          contractorId: dto.contractorId,
          active: dto.active,
          ...(dto.pin !== undefined && {
            pinHash: await bcrypt.hash(dto.pin, SALT_ROUNDS),
            failedPinAttempts: 0,
            lockedUntil: null,
          }),
        },
      });
      if (projectIds) {
        await tx.fieldAssignment.deleteMany({
          where: { userId: id, projectId: { notIn: projectIds } },
        });
        await tx.fieldAssignment.createMany({
          data: projectIds.map((projectId) => ({ userId: id, projectId })),
          skipDuplicates: true,
        });
        projectIds.forEach((p) => touched.add(p));
      }
    });
    for (const projectId of touched)
      this.events.emit({ type: 'plan.updated', projectId });
    return this.findOne(id);
  }

  /** A new PIN; also lifts a lockout. */
  async resetPin(id: number, dto: ResetPinDto) {
    await this.get(id);
    await this.prisma.user.update({
      where: { id },
      data: {
        pinHash: await bcrypt.hash(dto.pin, SALT_ROUNDS),
        failedPinAttempts: 0,
        lockedUntil: null,
      },
    });
    return this.findOne(id);
  }

  // ---------- Contractors ----------

  async contractors() {
    const rows = await this.prisma.contractor.findMany({
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      include: {
        _count: { select: { workers: true, fieldPlans: true, projects: true } },
      },
    });
    return rows.map(({ _count, ...c }) => ({
      ...c,
      workerCount: _count.workers,
      planCount: _count.fieldPlans,
      projectCount: _count.projects,
    }));
  }

  async createContractor(dto: SaveContractorDto) {
    const name = dto.name?.trim();
    if (!name) throw new BadRequestException('Shkruani emrin e kontraktorit');
    const row = await this.prisma.contractor.create({
      data: { name, ...this.contractorFields(dto) },
    });
    return this.contractorView(row.id);
  }

  async updateContractor(id: number, dto: SaveContractorDto) {
    await this.getContractor(id);
    const name = dto.name === undefined ? undefined : dto.name.trim();
    if (name !== undefined && !name)
      throw new BadRequestException('Shkruani emrin e kontraktorit');
    await this.prisma.contractor.update({
      where: { id },
      data: { name, ...this.contractorFields(dto) },
    });
    return this.contractorView(id);
  }

  /** Only while nothing uses it (workers, field plans, projects). */
  async removeContractor(id: number) {
    const view = await this.contractorView(id);
    if (view.workerCount || view.planCount || view.projectCount) {
      throw new ConflictException(
        'Kontraktori ka punëtorë, plane ose projekte të lidhura dhe nuk mund të fshihet.',
      );
    }
    await this.prisma.contractor.delete({ where: { id } });
    return view;
  }

  // ---------- Helpers ----------

  private view(r: WorkerRow, lastReportAt: Date | null) {
    return {
      id: r.id,
      fullName: r.fullName,
      name: r.fullName,
      phone: r.phone,
      active: r.active,
      locked: r.lockedUntil !== null && r.lockedUntil > new Date(),
      lockedUntil:
        r.lockedUntil && r.lockedUntil > new Date() ? r.lockedUntil : null,
      contractor: r.contractor,
      projects: r.fieldAssignments.map((a) => a.project),
      projectIds: r.fieldAssignments.map((a) => a.project.id),
      lastReportAt,
      createdAt: r.createdAt,
    };
  }

  private async get(id: number) {
    const row = await this.prisma.user.findFirst({
      where: { id, kind: UserKind.FIELD_WORKER },
      select: workerSelect,
    });
    if (!row) throw new NotFoundException('Punëtori nuk u gjet');
    return row;
  }

  private async lastReportAt(id: number) {
    const last = await this.prisma.fieldReport.findFirst({
      where: { submittedById: id },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    return last?.createdAt ?? null;
  }

  private phone(raw: string) {
    const phone = normalizePhone(raw);
    if (!phone) throw new BadRequestException(PHONE_MESSAGE);
    return phone;
  }

  private async assertPhoneFree(phone: string, exceptId?: number) {
    const taken = await this.prisma.user.findFirst({
      where: {
        phone,
        ...(exceptId !== undefined && { NOT: { id: exceptId } }),
      },
      select: { id: true },
    });
    if (taken)
      throw new ConflictException(
        'Ky numër telefoni përdoret tashmë nga një punëtor tjetër',
      );
  }

  private async assertContractor(contractorId: number | null | undefined) {
    if (contractorId == null) return;
    await this.getContractor(contractorId, true);
  }

  private async assertProjects(projectIds: number[] | undefined) {
    const ids = [...new Set(projectIds ?? [])];
    if (ids.length === 0) return ids;
    const found = await this.prisma.project.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    const missing = ids.find((id) => !found.some((p) => p.id === id));
    if (missing !== undefined)
      throw new BadRequestException(`Projekti ${missing} nuk ekziston`);
    return ids;
  }

  private async getContractor(id: number, asInput = false) {
    const row = await this.prisma.contractor.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!row) {
      if (asInput)
        throw new BadRequestException(`Kontraktori ${id} nuk ekziston`);
      throw new NotFoundException('Kontraktori nuk u gjet');
    }
    return row;
  }

  private async contractorView(id: number) {
    const row = await this.prisma.contractor.findUnique({
      where: { id },
      include: {
        _count: { select: { workers: true, fieldPlans: true, projects: true } },
      },
    });
    if (!row) throw new NotFoundException('Kontraktori nuk u gjet');
    const { _count, ...c } = row;
    return {
      ...c,
      workerCount: _count.workers,
      planCount: _count.fieldPlans,
      projectCount: _count.projects,
    };
  }

  private contractorFields(dto: SaveContractorDto) {
    const text = (v: string | null | undefined) =>
      v === undefined ? undefined : v === null ? null : v.trim() || null;
    return {
      phone: text(dto.phone),
      notes: text(dto.notes),
      contactName: text(dto.contactName),
      email:
        dto.email === undefined
          ? undefined
          : dto.email?.trim().toLowerCase() || null,
      city: text(dto.city),
    };
  }
}
