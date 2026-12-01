import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CalendarCategory,
  DealOutcome,
  Prisma,
  ProjectEventKind,
  ProjectEventStatus,
  ShipmentStatus,
  TerreniPhaseStatus,
} from '@prisma/client';
import { addDays, differenceInCalendarDays, format } from 'date-fns';
import { STAGE_BY_KEY } from '../../common/phases';
import { trimToNull } from '../../common/normalize';
import { financaV2Enabled } from '../finance/v2/finance-v2.access';
import { PrismaService } from '../../database/prisma.service';
import { DAY, day, today, toDay } from '../stock/stock.utils';
import { CalendarItem } from './calendar.types';
import {
  CreateCalendarEntryDto,
  UpdateCalendarEntryDto,
} from './dto/entry.dto';

// The company calendar ("Takimet"): one list of dated things from across the
// app. Only CalendarEntry rows are stored here; meetings, project events,
// tasks, stage deadlines, invoices, shipments and Terreni phases are read
// live from their own tables, so a change there shows here at once.

/** The longest range one GET may ask for (a month view with its edges). */
export const MAX_RANGE_DAYS = 62;

// ---------- Rows ----------

const projectRef = { select: { id: true, title: true } } as const;

const entryInclude = {
  project: projectRef,
  createdBy: { select: { fullName: true } },
} satisfies Prisma.CalendarEntryInclude;
const meetingInclude = {
  project: projectRef,
  attendees: { select: { fullName: true }, orderBy: { fullName: 'asc' } },
} satisfies Prisma.MeetingInclude;
const eventInclude = {
  project: projectRef,
} satisfies Prisma.ProjectEventInclude;
const taskInclude = {
  project: projectRef,
  assignee: { select: { fullName: true } },
} satisfies Prisma.TaskInclude;
const stageSelect = {
  id: true,
  title: true,
  stage: true,
  stageDueAt: true,
  nextStep: true,
} satisfies Prisma.ProjectSelect;
const invoiceInclude = {
  project: projectRef,
  payments: { select: { amountEur: true } },
} satisfies Prisma.InvoiceInclude;
const shipmentInclude = {
  supplier: { select: { name: true } },
  project: projectRef, // set: straight to this site
} satisfies Prisma.ShipmentInclude;
const fieldInclude = {
  project: projectRef,
  templatePhase: { select: { nr: true, shortTitle: true } },
} satisfies Prisma.TerreniPhaseInclude;

export type EntryRow = Prisma.CalendarEntryGetPayload<{
  include: typeof entryInclude;
}>;
export type MeetingRow = Prisma.MeetingGetPayload<{
  include: typeof meetingInclude;
}>;
export type EventRow = Prisma.ProjectEventGetPayload<{
  include: typeof eventInclude;
}>;
export type TaskRow = Prisma.TaskGetPayload<{ include: typeof taskInclude }>;
export type StageRow = Prisma.ProjectGetPayload<{ select: typeof stageSelect }>;
export type InvoiceRow = Prisma.InvoiceGetPayload<{
  include: typeof invoiceInclude;
}>;
export type ShipmentRow = Prisma.ShipmentGetPayload<{
  include: typeof shipmentInclude;
}>;
export type FieldRow = Prisma.TerreniPhaseGetPayload<{
  include: typeof fieldInclude;
}>;

/** "Now", fixed once per request (and passed in by the tests). */
export interface Clock {
  today: string; // yyyy-MM-dd, Kosovo time
  now: Date;
}

// ---------- Helpers ----------

const projectLink = (id: number) => `/projects/${id}`;

/**
 * A timestamp column (Meeting.heldAt, Task.dueDate) as a day and a time.
 * A date picked without a time is stored as midnight (UTC when sent as
 * "yyyy-MM-dd"): that is an all-day item, not one at 00:00 / 02:00.
 */
export const stamp = (d: Date) => {
  if (d.getTime() === toDay(day(d)).getTime()) {
    return { date: day(d), time: null };
  }
  const time = format(d, 'HH:mm');
  return {
    date: format(d, 'yyyy-MM-dd'),
    time: time === '00:00' ? null : time,
  };
};

/** Long notes cut to one short line. */
const short = (text: string | null, max = 60) => {
  const line = text?.trim().split('\n')[0].trim();
  if (!line) return null;
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
};

const line = (...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join(' · ') || null;

// Money is added up in whole cents, as in FinanceService.
const cents = (d: Prisma.Decimal) => Math.round(d.toNumber() * 100);
/** 620000 -> "€6.200", 620050 -> "€6.200,50". */
const eur = (c: number) =>
  `€${(c / 100).toLocaleString('de-DE', { maximumFractionDigits: 2 })}`;

/** Fills the fields most sources leave empty. */
const item = (
  fields: Pick<CalendarItem, 'key' | 'source' | 'category' | 'title' | 'date'> &
    Partial<CalendarItem>,
): CalendarItem => ({
  endDate: null,
  time: null,
  endTime: null,
  detail: null,
  project: null,
  link: null,
  done: false,
  late: false,
  entry: null,
  ...fields,
});

/** Calendar colour of a project event. */
export const EVENT_CATEGORY: Record<ProjectEventKind, CalendarCategory> = {
  MEETING: CalendarCategory.MEETING,
  CALL: CalendarCategory.MEETING,
  OFFER: CalendarCategory.MEETING,
  VISIT: CalendarCategory.SITE,
  INSTALL: CalendarCategory.SITE,
  DELIVERY: CalendarCategory.DELIVERY,
  DOCUMENTS: CalendarCategory.DEADLINE,
  OTHER: CalendarCategory.OTHER,
};

// ---------- One mapper per source ----------

export const fromEntry = (e: EntryRow, clock: Clock) => {
  const date = day(e.date);
  const end = e.endTime ?? e.time;
  return item({
    key: `entry-${e.id}`,
    source: 'ENTRY',
    category: e.category,
    title: e.title,
    date,
    time: e.time,
    endTime: e.endTime,
    detail: line(e.project?.title, short(e.note)),
    project: e.project,
    link: e.project ? projectLink(e.project.id) : null,
    // Held once its day (or its end time today) has passed.
    done:
      date < clock.today ||
      (date === clock.today && !!end && end <= format(clock.now, 'HH:mm')),
    entry: { id: e.id, note: e.note, createdBy: e.createdBy?.fullName ?? null },
  });
};

export const fromMeeting = (m: MeetingRow, clock: Clock) =>
  item({
    key: `meeting-${m.id}`,
    source: 'MEETING',
    category: CalendarCategory.MEETING,
    title: m.title,
    ...stamp(m.heldAt),
    detail: line(m.attendees.map((a) => a.fullName).join(', ')),
    project: m.project,
    link: '/meetings',
    done: m.heldAt < clock.now,
  });

export const fromEvent = (e: EventRow, clock: Clock) => {
  const date = day(e.date);
  return item({
    key: `event-${e.id}`,
    source: 'PROJECT_EVENT',
    category: EVENT_CATEGORY[e.kind],
    title: e.title,
    date,
    time: e.time,
    detail: line(e.project.title, short(e.note)),
    project: e.project,
    link: projectLink(e.projectId),
    done: e.status === ProjectEventStatus.DONE,
    late: e.status === ProjectEventStatus.PLANNED && date < clock.today,
  });
};

export const fromTask = (t: TaskRow & { dueDate: Date }, clock: Clock) => {
  const due = stamp(t.dueDate);
  const done = t.doneAt !== null;
  return item({
    key: `task-${t.id}`,
    source: 'TASK',
    category: CalendarCategory.DEADLINE,
    title: `Afati: ${t.title}`,
    ...due,
    detail: line(t.assignee?.fullName, t.project?.title),
    project: t.project,
    link: t.project ? projectLink(t.project.id) : null,
    done,
    late: !done && due.date < clock.today,
  });
};

export const fromStageDue = (
  p: StageRow & { stageDueAt: Date },
  clock: Clock,
) => {
  const date = day(p.stageDueAt);
  return item({
    key: `stage-${p.id}`,
    source: 'STAGE_DUE',
    category: CalendarCategory.DEADLINE,
    title: `${p.title}: afati i fazës ${STAGE_BY_KEY[p.stage].label}`,
    date,
    detail: short(p.nextStep),
    project: { id: p.id, title: p.title },
    link: projectLink(p.id),
    late: date < clock.today,
  });
};

export const fromInvoice = (i: InvoiceRow, clock: Clock) => {
  const date = day(i.dueDate);
  const amount = cents(i.amountEur);
  const paid = i.payments.reduce((t, p) => t + cents(p.amountEur), 0);
  const remaining = Math.max(0, amount - paid);
  return item({
    key: `invoice-${i.id}`,
    source: 'INVOICE',
    category: CalendarCategory.MONEY,
    title: `Pagesa: ${i.number}`,
    date,
    // What is still to be paid; the whole amount once it is paid.
    detail: line(eur(remaining || amount), i.project?.title),
    project: i.project,
    link: '/finance',
    done: remaining === 0,
    late: remaining > 0 && date < clock.today,
  });
};

export const fromShipment = (s: ShipmentRow, clock: Clock) => {
  const received = s.status === ShipmentStatus.RECEIVED;
  const date = day(received && s.receivedAt ? s.receivedAt : s.expectedAt);
  return item({
    key: `shipment-${s.id}`,
    source: 'SHIPMENT',
    category: CalendarCategory.DELIVERY,
    title: s.project ? `Arrin në terren: ${s.name}` : `Arrin: ${s.name}`,
    date,
    detail: line(s.supplier?.name, s.origin),
    project: s.project,
    link: '/stock?tab=shipments',
    done: received,
    late: s.status === ShipmentStatus.IN_TRANSIT && date < clock.today,
  });
};

/** A Terreni phase with plan dates (the Plani tab's Gantt), on its days. */
export const fromFieldPhase = (
  f: FieldRow & { planStart: Date },
  clock: Clock,
) => {
  const date = day(f.planStart);
  const end = f.planEnd ? day(f.planEnd) : null;
  const done = f.status === TerreniPhaseStatus.KRYER;
  const endDate = end && end > date ? end : null;
  return item({
    key: `terreni-${f.id}`,
    source: 'FIELD',
    category: CalendarCategory.SITE,
    title: `${f.project.title}: ${f.templatePhase.nr} ${f.templatePhase.shortTitle}`,
    date,
    endDate,
    project: f.project,
    link: `/terreni/${f.projectId}/faza/${f.code}`,
    done,
    // Not finished by its planned last day.
    late: !done && (endDate ?? date) < clock.today,
  });
};

/** By day, all-day items first, then by time (and title, to stay stable). */
export const byWhen = (a: CalendarItem, b: CalendarItem) =>
  a.date.localeCompare(b.date) ||
  Number(a.time !== null) - Number(b.time !== null) ||
  (a.time ?? '').localeCompare(b.time ?? '') ||
  a.title.localeCompare(b.title);

// ---------- Range ----------

/** Checks ?from=&to= (both days included), or throws a readable 400. */
export const parseRange = (from?: string, to?: string) => {
  for (const [name, value] of [
    ['from', from],
    ['to', to],
  ] as const) {
    // DAY alone would let "2026-13-01" or "2026-02-31" through.
    const valid =
      !!value &&
      DAY.test(value) &&
      !isNaN(toDay(value).getTime()) &&
      day(toDay(value)) === value;
    if (!valid) {
      throw new BadRequestException(
        `Data "${name}" duhet të jetë një datë e vlefshme në formatin yyyy-MM-dd`,
      );
    }
  }
  if (from! > to!) {
    throw new BadRequestException(
      'Data e fillimit nuk mund të jetë pas datës së mbarimit',
    );
  }
  if (differenceInCalendarDays(toDay(to!), toDay(from!)) + 1 > MAX_RANGE_DAYS) {
    throw new BadRequestException(
      `Periudha mund të jetë deri në ${MAX_RANGE_DAYS} ditë`,
    );
  }
  return { from: from!, to: to! };
};

@Injectable()
export class CalendarService {
  constructor(private prisma: PrismaService) {}

  // GET /calendar?from=&to=
  async findRange(fromRaw?: string, toRaw?: string): Promise<CalendarItem[]> {
    const { from, to } = parseRange(fromRaw, toRaw);
    const clock: Clock = { today: today(), now: new Date() };

    // DATE columns: UTC-midnight days.
    const first = toDay(from);
    const last = toDay(to);
    const days = { gte: first, lte: last };
    // Timestamps: wide enough for both UTC-midnight dates and local times;
    // the exact day is checked after mapping (inRange below).
    const stamps = {
      gte: new Date(Math.min(first.getTime(), +new Date(`${from}T00:00:00`))),
      lt: new Date(
        Math.max(
          addDays(last, 1).getTime(),
          addDays(new Date(`${to}T00:00:00`), 1).getTime(),
        ),
      ),
    };

    const [
      entries,
      meetings,
      events,
      tasks,
      stages,
      invoices,
      shipments,
      phases,
    ] = await Promise.all([
      this.prisma.calendarEntry.findMany({
        where: { date: days },
        include: entryInclude,
      }),
      this.prisma.meeting.findMany({
        where: { heldAt: stamps },
        include: meetingInclude,
      }),
      this.prisma.projectEvent.findMany({
        where: { date: days },
        include: eventInclude,
      }),
      this.prisma.task.findMany({
        where: { dueDate: stamps },
        include: taskInclude,
      }),
      this.prisma.project.findMany({
        where: { outcome: DealOutcome.OPEN, stageDueAt: days },
        select: stageSelect,
      }),
      // Financa v2 has no due dates (spec 8.0): no invoice days then.
      financaV2Enabled()
        ? Promise.resolve([])
        : this.prisma.invoice.findMany({
            where: { cancelledAt: null, dueDate: days },
            include: invoiceInclude,
          }),
      // Received: on the day it came (or the expected day if not recorded).
      this.prisma.shipment.findMany({
        where: {
          OR: [
            { status: ShipmentStatus.IN_TRANSIT, expectedAt: days },
            { status: ShipmentStatus.RECEIVED, receivedAt: days },
            {
              status: ShipmentStatus.RECEIVED,
              receivedAt: null,
              expectedAt: days,
            },
          ],
        },
        include: shipmentInclude,
      }),
      // Starts by the last day and is still running on the first.
      this.prisma.terreniPhase.findMany({
        where: {
          planStart: { lte: last },
          status: { not: TerreniPhaseStatus.NUK_APLIKOHET },
          OR: [{ planStart: { gte: first } }, { planEnd: { gte: first } }],
        },
        include: fieldInclude,
      }),
    ]);

    const inRange = (i: CalendarItem) =>
      i.date <= to && (i.endDate ?? i.date) >= from;

    return [
      ...entries.map((e) => fromEntry(e, clock)),
      ...meetings.map((m) => fromMeeting(m, clock)),
      ...events.map((e) => fromEvent(e, clock)),
      ...tasks.map((t) => fromTask({ ...t, dueDate: t.dueDate! }, clock)),
      ...stages.map((p) =>
        fromStageDue({ ...p, stageDueAt: p.stageDueAt! }, clock),
      ),
      ...invoices.map((i) => fromInvoice(i, clock)),
      ...shipments.map((s) => fromShipment(s, clock)),
      ...phases.map((f) =>
        fromFieldPhase({ ...f, planStart: f.planStart! }, clock),
      ),
    ]
      .filter(inRange)
      .sort(byWhen);
  }

  // ---------- Entries ----------

  // POST /calendar/entries
  async createEntry(dto: CreateCalendarEntryDto, userId: number) {
    const time = dto.time || null;
    const endTime = this.checkEndTime(time, dto.endTime || null);
    if (dto.projectId != null) await this.checkProject(dto.projectId);

    const entry = await this.prisma.calendarEntry.create({
      data: {
        title: dto.title.trim(),
        date: toDay(dto.date),
        time,
        endTime,
        category: dto.category ?? CalendarCategory.MEETING,
        note: trimToNull(dto.note) ?? null,
        projectId: dto.projectId ?? null,
        createdById: userId,
      },
      include: entryInclude,
    });
    return fromEntry(entry, { today: today(), now: new Date() });
  }

  // PATCH /calendar/entries/:id
  async updateEntry(id: number, dto: UpdateCalendarEntryDto) {
    const existing = await this.findEntry(id);

    const time = dto.time !== undefined ? dto.time || null : existing.time;
    // Clearing the time makes it all day: a stored end time goes with it.
    const endTime =
      dto.endTime !== undefined
        ? this.checkEndTime(time, dto.endTime || null)
        : time
          ? this.checkEndTime(time, existing.endTime)
          : null;
    if (dto.projectId != null) await this.checkProject(dto.projectId);

    const entry = await this.prisma.calendarEntry.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.date !== undefined && { date: toDay(dto.date) }),
        time,
        endTime,
        ...(dto.category !== undefined && { category: dto.category }),
        ...(dto.note !== undefined && { note: trimToNull(dto.note) }),
        ...(dto.projectId !== undefined && { projectId: dto.projectId }),
      },
      include: entryInclude,
    });
    return fromEntry(entry, { today: today(), now: new Date() });
  }

  // DELETE /calendar/entries/:id
  async removeEntry(id: number) {
    await this.findEntry(id);
    await this.prisma.calendarEntry.delete({ where: { id } });
  }

  private async findEntry(id: number) {
    const entry = await this.prisma.calendarEntry.findUnique({ where: { id } });
    if (!entry) throw new NotFoundException('Shënimi në kalendar nuk u gjet');
    return entry;
  }

  private async checkProject(id: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!project) throw new BadRequestException('Projekti nuk u gjet');
  }

  /** An end time needs a start time and can't be before it. */
  private checkEndTime(time: string | null, endTime: string | null) {
    if (!endTime) return null;
    if (!time) {
      throw new BadRequestException(
        'Ora e mbarimit mund të vendoset vetëm bashkë me orën e fillimit',
      );
    }
    if (endTime < time) {
      throw new BadRequestException(
        'Ora e mbarimit nuk mund të jetë para orës së fillimit',
      );
    }
    return endTime;
  }
}
