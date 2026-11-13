import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StockRole, TerreniMemberRole, UserKind } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'crypto';
import { assertConfirmed } from '../../common/confirm';
import { normalizePhone } from '../../common/normalize';
import { PrismaService } from '../../database/prisma.service';
import { SALT_ROUNDS } from '../auth/auth.service';
import type {
  ReporterInput,
  ReporterPatchInput,
  ReporterView,
  StaffPersonView,
} from './shared/terreni-types';
import { terreniAccessOf, terreniUserSelect } from './terreni-access';
import { TerreniEventsService } from './terreni-events.service';
import { audit } from './terreni-state';
import type { TerreniContext } from './terreni.guard';

// Never selects pinHash / passwordHash.
const reporterSelect = {
  id: true,
  fullName: true,
  phone: true,
  active: true,
  lockedUntil: true,
  createdAt: true,
  contractor: { select: { id: true, name: true } },
  terreniMemberships: {
    where: { role: TerreniMemberRole.RAPORTUES },
    select: {
      project: { select: { id: true, title: true, code: true } },
    },
  },
} satisfies Prisma.UserSelect;

type ReporterRow = Prisma.UserGetPayload<{ select: typeof reporterSelect }>;

const PHONE_MESSAGE =
  'Numri i telefonit nuk është i vlefshëm (p.sh. 044 111 222 ose +383 44 111 222)';
const PHONE_TAKEN =
  'Ky numër telefoni përdoret tashmë nga një përdorues tjetër';
const NOT_FOUND = 'Raportuesi nuk u gjet';

type Tx = Prisma.TransactionClient;

// The subcontractor's reporters ("raportuesit e terrenit"): phone + PIN
// logins (User.kind FIELD_WORKER), each attached to one project as its
// RAPORTUES member. Managed by engineers and admins (manage).
@Injectable()
export class TerreniReportersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: TerreniEventsService,
  ) {}

  /** GET /terreni/reporters */
  async findAll(): Promise<ReporterView[]> {
    const rows = await this.prisma.user.findMany({
      where: { kind: UserKind.FIELD_WORKER },
      orderBy: [{ active: 'desc' }, { fullName: 'asc' }, { id: 'asc' }],
      select: reporterSelect,
    });
    const last = await this.prisma.terreniReport.groupBy({
      by: ['reporterId'],
      where: { reporterId: { in: rows.map((r) => r.id) }, deletedAt: null },
      _max: { submittedAt: true },
    });
    const lastBy = new Map(last.map((l) => [l.reporterId, l._max.submittedAt]));
    return rows.map((r) => this.view(r, lastBy.get(r.id) ?? null));
  }

  /** GET /terreni/staff — who can be a member (MBIKEQYRES / INXHINIER). */
  async staff(): Promise<StaffPersonView[]> {
    const rows = await this.prisma.user.findMany({
      where: { kind: UserKind.STAFF, active: true },
      orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
      select: { ...terreniUserSelect, email: true },
    });
    return rows.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      access: terreniAccessOf(u),
    }));
  }

  async findOne(id: number): Promise<ReporterView> {
    const row = await this.prisma.user.findFirst({
      where: { id, kind: UserKind.FIELD_WORKER },
      select: reporterSelect,
    });
    if (!row) throw new NotFoundException(NOT_FOUND);
    const last = await this.prisma.terreniReport.findFirst({
      where: { reporterId: id, deletedAt: null },
      orderBy: { submittedAt: 'desc' },
      select: { submittedAt: true },
    });
    return this.view(row, last?.submittedAt ?? null);
  }

  /** POST /terreni/reporters */
  async create(
    dto: ReporterInput,
    actor: TerreniContext,
  ): Promise<ReporterView> {
    const phone = this.phone(dto.phone);
    const projectId = dto.projectId ?? null;
    const id = await this.prisma.$transaction(async (tx) => {
      await this.assertPhoneFree(tx, phone);
      await this.assertContractor(tx, dto.contractorId);
      if (projectId !== null) await this.assertProject(tx, projectId);
      const user = await tx.user.create({
        data: {
          kind: UserKind.FIELD_WORKER,
          fullName: dto.fullName.trim(),
          phone,
          // A login needs an email and a password; a reporter has neither
          // (unique placeholder, a hash nobody knows: email login is refused).
          email: `terren-${randomUUID()}@field.invalid`,
          passwordHash: await bcrypt.hash(
            randomBytes(32).toString('hex'),
            SALT_ROUNDS,
          ),
          pinHash: await bcrypt.hash(dto.pin, SALT_ROUNDS),
          contractorId: dto.contractorId ?? null,
          stockRole: StockRole.VIEWER,
        },
        select: { id: true },
      });
      if (projectId !== null) {
        await tx.terreniMember.create({
          data: {
            projectId,
            userId: user.id,
            role: TerreniMemberRole.RAPORTUES,
          },
        });
        await audit(tx, {
          projectId,
          tableName: 'TerreniMember',
          rowId: projectId,
          action: 'members.set',
          actorId: actor.user.id,
          after: { added: { userId: user.id, role: 'RAPORTUES' } },
        });
      }
      return user.id;
    });
    if (projectId !== null)
      this.events.emit({ type: 'plan.updated', projectId });
    return this.findOne(id);
  }

  /** PATCH /terreni/reporters/:id */
  async update(
    id: number,
    dto: ReporterPatchInput,
    actor: TerreniContext,
  ): Promise<ReporterView> {
    const before = await this.prisma.user.findFirst({
      where: { id, kind: UserKind.FIELD_WORKER },
      select: reporterSelect,
    });
    if (!before) throw new NotFoundException(NOT_FOUND);
    // Deactivating logs the reporter out of the app: needs the confirmation.
    if (dto.active === false && before.active) assertConfirmed(dto.confirm);
    const phone = dto.phone === undefined ? undefined : this.phone(dto.phone);
    const touched = new Set<number>();
    await this.prisma.$transaction(async (tx) => {
      if (phone !== undefined && phone !== before.phone) {
        await this.assertPhoneFree(tx, phone, id);
      }
      await this.assertContractor(tx, dto.contractorId);
      await tx.user.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined && { fullName: dto.fullName.trim() }),
          ...(phone !== undefined && { phone }),
          ...(dto.contractorId !== undefined && {
            contractorId: dto.contractorId,
          }),
          ...(dto.active !== undefined && { active: dto.active }),
          ...(dto.pin !== undefined && {
            pinHash: await bcrypt.hash(dto.pin, SALT_ROUNDS),
            failedPinAttempts: 0,
            lockedUntil: null,
          }),
        },
      });
      if (dto.projectId !== undefined) {
        const current = before.terreniMemberships[0]?.project.id ?? null;
        if (dto.projectId !== current) {
          if (dto.projectId !== null)
            await this.assertProject(tx, dto.projectId);
          await tx.terreniMember.deleteMany({
            where: { userId: id, role: TerreniMemberRole.RAPORTUES },
          });
          if (current !== null) {
            touched.add(current);
            await audit(tx, {
              projectId: current,
              tableName: 'TerreniMember',
              rowId: current,
              action: 'members.set',
              actorId: actor.user.id,
              before: { removed: { userId: id, role: 'RAPORTUES' } },
            });
          }
          if (dto.projectId !== null) {
            touched.add(dto.projectId);
            await tx.terreniMember.create({
              data: {
                projectId: dto.projectId,
                userId: id,
                role: TerreniMemberRole.RAPORTUES,
              },
            });
            await audit(tx, {
              projectId: dto.projectId,
              tableName: 'TerreniMember',
              rowId: dto.projectId,
              action: 'members.set',
              actorId: actor.user.id,
              after: { added: { userId: id, role: 'RAPORTUES' } },
            });
          }
        }
      }
    });
    for (const projectId of touched) {
      this.events.emit({ type: 'plan.updated', projectId });
    }
    return this.findOne(id);
  }

  // ---------- Helpers ----------

  private view(r: ReporterRow, lastReportAt: Date | null): ReporterView {
    const locked = r.lockedUntil !== null && r.lockedUntil > new Date();
    return {
      id: r.id,
      fullName: r.fullName,
      phone: r.phone,
      active: r.active,
      locked,
      lockedUntil: locked ? r.lockedUntil!.toISOString() : null,
      contractor: r.contractor,
      project: r.terreniMemberships[0]?.project ?? null,
      lastReportAt: lastReportAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    };
  }

  private phone(raw: string) {
    const phone = normalizePhone(raw);
    if (!phone) throw new BadRequestException(PHONE_MESSAGE);
    return phone;
  }

  private async assertPhoneFree(tx: Tx, phone: string, exceptId?: number) {
    const taken = await tx.user.findFirst({
      where: {
        phone,
        ...(exceptId !== undefined && { NOT: { id: exceptId } }),
      },
      select: { id: true },
    });
    if (taken) throw new ConflictException(PHONE_TAKEN);
  }

  private async assertContractor(
    tx: Tx,
    contractorId: number | null | undefined,
  ) {
    if (contractorId == null) return;
    const row = await tx.contractor.findUnique({
      where: { id: contractorId },
      select: { id: true },
    });
    if (!row) {
      throw new BadRequestException(`Kontraktori ${contractorId} nuk ekziston`);
    }
  }

  private async assertProject(tx: Tx, projectId: number) {
    const row = await tx.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!row)
      throw new BadRequestException(`Projekti ${projectId} nuk ekziston`);
  }
}
