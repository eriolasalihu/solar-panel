import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DealOutcome, Prisma } from '@prisma/client';
import { differenceInCalendarDays, format } from 'date-fns';
import { sq } from 'date-fns/locale';
import { fillTemplate } from '../common/template';
import { PrismaService } from '../prisma/prisma.service';
import { ProcessService } from '../process/process.service';
import {
  CreateDependencyDto,
  CreateFollowUpDto,
  UpdateDependencyDto,
} from './dto/dependency.dto';
import { CreateMeetingDto, UpdateMeetingDto } from './dto/meeting.dto';
import { CreateTaskDto, UpdateTaskDto } from './dto/task.dto';
import { draftMeeting } from './meeting-draft';
import { toDate, trimToNull } from '../common/normalize';

/** Used when no "Letër rikujtimi" (or old "Follow-up letter") template exists yet. */
const DEFAULT_FOLLOW_UP = {
  subject: 'Rikujtim: {{detail}} për {{dealTitle}}',
  body: `Përshëndetje {{waitingFor}},

Po ju shkruaj sërish lidhur me {{detail}} për {{dealTitle}}. Jemi në pritje që nga {{since}} ({{daysWaiting}} ditë) dhe kjo tani po e mban në vend hapin e radhës.

A mund të na tregoni si qëndron puna, ose çfarë ju duhet ende nga ne?

Faleminderit,
{{senderName}}
{{companyName}}`,
};

const taskInclude = {
  assignee: { select: { id: true, fullName: true } },
  project: { select: { id: true, title: true } },
} satisfies Prisma.TaskInclude;

const dependencyInclude = {
  project: { select: { id: true, title: true, phase: true } },
  owner: { select: { id: true, fullName: true } },
  followUps: { orderBy: { sentAt: 'desc' }, take: 5 },
} satisfies Prisma.DependencyInclude;

const meetingInclude = {
  project: { select: { id: true, title: true } },
  createdBy: { select: { id: true, fullName: true } },
  attendees: { select: { id: true, fullName: true } },
  tasks: { include: taskInclude, orderBy: { id: 'asc' } },
} satisfies Prisma.MeetingInclude;

@Injectable()
export class WorkService {
  constructor(
    private prisma: PrismaService,
    private process: ProcessService,
  ) {}

  // ---------- Tasks ----------

  findTasks(filters: {
    open?: boolean;
    assigneeId?: number;
    projectId?: number;
  }) {
    return this.prisma.task.findMany({
      where: {
        ...(filters.open !== undefined && {
          doneAt: filters.open ? null : { not: null },
        }),
        assigneeId: filters.assigneeId,
        projectId: filters.projectId,
      },
      // Open first, then soonest due (no due date last).
      orderBy: [
        { doneAt: { sort: 'desc', nulls: 'first' } },
        { dueDate: { sort: 'asc', nulls: 'last' } },
        { createdAt: 'desc' },
      ],
      include: taskInclude,
    });
  }

  async createTask(dto: CreateTaskDto) {
    await this.assertLinks({
      employeeId: dto.assigneeId,
      projectId: dto.projectId,
    });
    return this.prisma.task.create({
      data: {
        title: dto.title.trim(),
        notes: trimToNull(dto.notes) ?? null,
        dueDate: toDate(dto.dueDate) ?? null,
        assigneeId: dto.assigneeId ?? null,
        projectId: dto.projectId ?? null,
      },
      include: taskInclude,
    });
  }

  async updateTask(id: number, dto: UpdateTaskDto) {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new NotFoundException(`Detyra ${id} nuk u gjet`);
    await this.assertLinks({
      employeeId: dto.assigneeId,
      projectId: dto.projectId,
    });
    return this.prisma.task.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        notes: trimToNull(dto.notes),
        dueDate: toDate(dto.dueDate),
        assigneeId: dto.assigneeId,
        projectId: dto.projectId,
        ...(dto.done !== undefined && {
          doneAt: dto.done ? (task.doneAt ?? new Date()) : null,
        }),
      },
      include: taskInclude,
    });
  }

  async removeTask(id: number) {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new NotFoundException(`Detyra ${id} nuk u gjet`);
    return this.prisma.task.delete({ where: { id } });
  }

  // ---------- Waiting on ----------

  async findDependencies(open?: boolean) {
    const rows = await this.prisma.dependency.findMany({
      where:
        open === undefined ? {} : { resolvedAt: open ? null : { not: null } },
      // Longest wait on top.
      orderBy: [
        { resolvedAt: { sort: 'desc', nulls: 'first' } },
        { since: 'asc' },
      ],
      include: dependencyInclude,
    });
    return rows.map(withDays);
  }

  async createDependency(dto: CreateDependencyDto) {
    await this.assertLinks({
      employeeId: dto.ownerId,
      projectId: dto.projectId,
    });
    const row = await this.prisma.dependency.create({
      data: {
        waitingFor: dto.waitingFor.trim(),
        detail: trimToNull(dto.detail) ?? null,
        type: dto.type,
        since: dto.since ? new Date(dto.since) : undefined,
        projectId: dto.projectId ?? null,
        ownerId: dto.ownerId ?? null,
      },
      include: dependencyInclude,
    });
    return withDays(row);
  }

  async updateDependency(id: number, dto: UpdateDependencyDto) {
    const dep = await this.findDependency(id);
    await this.assertLinks({
      employeeId: dto.ownerId,
      projectId: dto.projectId,
    });
    const row = await this.prisma.dependency.update({
      where: { id },
      data: {
        ...(dto.waitingFor !== undefined && {
          waitingFor: dto.waitingFor.trim(),
        }),
        detail: trimToNull(dto.detail),
        type: dto.type,
        ...(dto.since !== undefined && { since: new Date(dto.since) }),
        projectId: dto.projectId,
        ownerId: dto.ownerId,
        ...(dto.resolved !== undefined && {
          resolvedAt: dto.resolved ? (dep.resolvedAt ?? new Date()) : null,
        }),
      },
      include: dependencyInclude,
    });
    return withDays(row);
  }

  async removeDependency(id: number) {
    await this.findDependency(id);
    return this.prisma.dependency.delete({ where: { id } });
  }

  /**
   * A ready-to-send follow-up message, filled from the "Letër rikujtimi"
   * template (the old English name "Follow-up letter" still matches) or a
   * built-in default. Nothing is sent or saved.
   */
  async followUpDraft(id: number, userId: number) {
    const dep = await this.findDependency(id);
    const template =
      (await this.prisma.documentTemplate.findFirst({
        where: {
          OR: ['Letër rikujtimi', 'Follow-up letter'].map((name) => ({
            name: { equals: name, mode: Prisma.QueryMode.insensitive },
          })),
        },
        orderBy: { id: 'asc' }, // oldest wins if the name was reused
      })) ?? DEFAULT_FOLLOW_UP;

    const values: Record<string, string | number | null> = {
      ...(await this.process.templateValues(userId, dep.projectId)),
      waitingFor: dep.waitingFor,
      detail: dep.detail ?? 'çështjen e hapur',
      since: format(dep.since, 'd MMMM yyyy', { locale: sq }).toLowerCase(),
      daysWaiting: differenceInCalendarDays(new Date(), dep.since),
    };
    if (!dep.projectId) values.dealTitle = 'projektin tonë';

    return {
      to: dep.waitingFor,
      subject: template.subject ? fillTemplate(template.subject, values) : null,
      body: fillTemplate(template.body, values),
      templateName: 'name' in template ? template.name : 'Rikujtimi standard',
    };
  }

  /** Records that someone chased the dependency (updates "last follow-up"). */
  async logFollowUp(id: number, dto: CreateFollowUpDto, userId: number) {
    await this.findDependency(id);
    const sentAt = new Date();
    await this.prisma.$transaction([
      this.prisma.followUp.create({
        data: {
          dependencyId: id,
          message: dto.message ?? null,
          userId,
          sentAt,
        },
      }),
      this.prisma.dependency.update({
        where: { id },
        data: { lastFollowUpAt: sentAt },
      }),
    ]);
    return withDays(
      await this.prisma.dependency.findUniqueOrThrow({
        where: { id },
        include: dependencyInclude,
      }),
    );
  }

  // ---------- Meetings ----------

  findMeetings() {
    return this.prisma.meeting.findMany({
      orderBy: [{ heldAt: 'desc' }, { createdAt: 'desc' }],
      include: meetingInclude,
    });
  }

  async findMeeting(id: number) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id },
      include: meetingInclude,
    });
    if (!meeting) throw new NotFoundException(`Takimi ${id} nuk u gjet`);
    return meeting;
  }

  /** Notes in, a suggested record out. Nothing is saved. */
  async draftMeeting(notes: string) {
    const [people, deals] = await Promise.all([
      this.prisma.employee.findMany({ select: { id: true, fullName: true } }),
      this.prisma.project.findMany({
        where: { outcome: DealOutcome.OPEN },
        select: { id: true, title: true, partner: { select: { name: true } } },
      }),
    ]);
    return draftMeeting(
      notes,
      people,
      deals.map((d) => ({
        id: d.id,
        title: d.title,
        partnerName: d.partner.name,
      })),
    );
  }

  /** Saves the confirmed record and creates its action items as tasks. */
  async createMeeting(dto: CreateMeetingDto, userId: number) {
    await this.assertLinks({ projectId: dto.projectId });
    const people = [
      ...(dto.attendeeIds ?? []),
      ...(dto.tasks ?? [])
        .map((t) => t.assigneeId)
        .filter((x): x is number => x != null),
    ];
    await this.assertEmployees(people);

    const meeting = await this.prisma.meeting.create({
      data: {
        title: dto.title.trim(),
        heldAt: new Date(dto.heldAt),
        rawNotes: dto.rawNotes,
        summary: trimToNull(dto.summary) ?? null,
        decisions: (dto.decisions ?? []).map((d) => d.trim()).filter(Boolean),
        projectId: dto.projectId ?? null,
        createdById: userId,
        attendees: { connect: (dto.attendeeIds ?? []).map((id) => ({ id })) },
        tasks: {
          create: (dto.tasks ?? []).map((t) => ({
            title: t.title.trim(),
            assigneeId: t.assigneeId ?? null,
            dueDate: t.dueDate ? new Date(t.dueDate) : null,
            // Tasks from a deal's meeting belong to that deal too.
            projectId: dto.projectId ?? null,
          })),
        },
      },
      include: meetingInclude,
    });
    return meeting;
  }

  async updateMeeting(id: number, dto: UpdateMeetingDto) {
    await this.findMeeting(id);
    await this.assertLinks({ projectId: dto.projectId });
    if (dto.attendeeIds) await this.assertEmployees(dto.attendeeIds);
    return this.prisma.meeting.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.heldAt !== undefined && { heldAt: new Date(dto.heldAt) }),
        summary: trimToNull(dto.summary),
        ...(dto.decisions && {
          decisions: dto.decisions.map((d) => d.trim()).filter(Boolean),
        }),
        projectId: dto.projectId,
        ...(dto.attendeeIds && {
          attendees: { set: dto.attendeeIds.map((aid) => ({ id: aid })) },
        }),
      },
      include: meetingInclude,
    });
  }

  async removeMeeting(id: number) {
    await this.findMeeting(id);
    // Its tasks stay, just unlinked from the meeting.
    return this.prisma.meeting.delete({ where: { id } });
  }

  // ---------- helpers ----------

  private async findDependency(id: number) {
    const dep = await this.prisma.dependency.findUnique({ where: { id } });
    if (!dep) throw new NotFoundException(`Pritja ${id} nuk u gjet`);
    return dep;
  }

  private async assertLinks(links: {
    employeeId?: number | null;
    projectId?: number | null;
  }) {
    if (links.employeeId != null)
      await this.assertEmployees([links.employeeId]);
    if (links.projectId != null) {
      const project = await this.prisma.project.findUnique({
        where: { id: links.projectId },
      });
      if (!project)
        throw new BadRequestException(
          `Projekti ${links.projectId} nuk ekziston`,
        );
    }
  }

  private async assertEmployees(ids: number[]) {
    const unique = [...new Set(ids)];
    if (!unique.length) return;
    const found = await this.prisma.employee.count({
      where: { id: { in: unique } },
    });
    if (found !== unique.length) {
      throw new BadRequestException('Një nga personat e zgjedhur nuk ekziston');
    }
  }
}

/** Adds daysWaiting (still open: until today; resolved: until resolved). */
const withDays = <T extends { since: Date; resolvedAt: Date | null }>(
  row: T,
) => ({
  ...row,
  daysWaiting: differenceInCalendarDays(
    row.resolvedAt ?? new Date(),
    row.since,
  ),
});
