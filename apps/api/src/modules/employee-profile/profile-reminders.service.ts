import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { EmployeeStatus, Prisma, StockRole } from '@prisma/client';
import { kosovoDay } from '../../common/kosovo-time';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { employeeProfileEnabled } from './employee-profile-flag';
import { balance, LEAVE_SETTINGS } from './engine/leave-engine';
import { certificatesDue } from './engine/pay-engine';
import { dayOf, LeaveData } from './leave-data';
import { LeaveService } from './leave.service';
import { PayService } from './pay.service';

const EVERY_MS = 60 * 60_000;
const FIRST_RUN_MS = 90_000;

type Tx = Prisma.TransactionClient;

const MONTHS = [
  'janar',
  'shkurt',
  'mars',
  'prill',
  'maj',
  'qershor',
  'korrik',
  'gusht',
  'shtator',
  'tetor',
  'nëntor',
  'dhjetor',
];
/** "31 janar 2027" (spec C-4). */
const longDate = (d: string) => {
  const [y, m, dd] = d.split('-').map(Number) as [number, number, number];
  return `${dd} ${MONTHS[m - 1]} ${y}`;
};
/** "3 ditë", "1,5 ditë" (ditë is the same in the plural). */
const daysWord = (n: number) => `${String(n).replace('.', ',')} ditë`;

export interface ReminderPass {
  certificates: string[];
  carry: string[];
  financeSynced: number[];
}

// The reminders of spec section 7 that are notifications. One per event,
// never one per day: a ProfileReminder row keyed by the event is written in
// the same transaction as the notifications, so a second pass (or a second
// server) sends nothing.
// - A certificate expires within 30 days → the employee and the owners;
//   once more when it has expired. A renewed certificate stops both.
// - Last year's days still unused on 1 May → the employee and the owners.
// Contracts and probation are on Pasqyra and the profile (no notification);
// sick days and missing papers are on the profile only.
// Each pass also settles the carried days dropped after 30 June (the audit
// row) and keeps Financa → Pagat in step with salary rows that start today.
@Injectable()
export class ProfileRemindersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ProfileRemindersService.name);
  private timer: NodeJS.Timeout | null = null;
  private first: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly data: LeaveData,
    private readonly leave: LeaveService,
    private readonly pay: PayService,
  ) {}

  onModuleInit() {
    // Scripts and tests start the app context too: no timers there.
    if (
      process.env.PROFILE_REMINDERS === 'off' ||
      process.env.NODE_ENV === 'test'
    )
      return;
    this.first = setTimeout(() => void this.tick(), FIRST_RUN_MS);
    this.timer = setInterval(() => void this.tick(), EVERY_MS);
    this.first.unref();
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.first) clearTimeout(this.first);
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.running || !employeeProfileEnabled()) return;
    this.running = true;
    try {
      await this.run(new Date());
    } catch (error) {
      this.logger.error(
        `Kujtesat e profilit dështuan: ${(error as Error).message}`,
      );
    } finally {
      this.running = false;
    }
  }

  /** One pass at `now` (passed in, so tests choose the day). */
  async run(now: Date): Promise<ReminderPass> {
    const today = kosovoDay(now);
    const people = await this.prisma.employee.findMany({
      where: { status: EmployeeStatus.AKTIV },
      select: {
        id: true,
        fullName: true,
        user: { select: { id: true, active: true } },
      },
    });
    const pass: ReminderPass = {
      certificates: [],
      carry: [],
      financeSynced: [],
    };
    for (const person of people) {
      pass.certificates.push(...(await this.certificates(person, today)));
      const carry = await this.carry(person, today);
      if (carry) pass.carry.push(carry);
      await this.leave.settleCarry(person.id, today);
      if (await this.pay.syncFinance(this.prisma, person.id, today))
        pass.financeSynced.push(person.id);
    }
    return pass;
  }

  private async certificates(person: Person, today: string) {
    const rows = await this.prisma.certificate.findMany({
      where: { employeeId: person.id, cancelledAt: null },
      select: { id: true, name: true, expiresOn: true, cancelledAt: true },
    });
    const due = certificatesDue(
      rows.map((r) => ({ ...r, expiresOn: r.expiresOn && dayOf(r.expiresOn) })),
      today,
    );
    const sent: string[] = [];
    for (const { row, state } of due) {
      const expired = state === 'SKADUAR';
      const key = `cert:${row.id}:${expired ? 'expired' : 'soon'}`;
      const ok = await this.once(key, person.id, async (tx) =>
        this.notifyPersonAndOwners(tx, person, {
          type: 'profile.certificate_expiry',
          title: expired
            ? `Certifikata «${row.name}» e ${person.fullName} ka skaduar`
            : `Certifikata «${row.name}» e ${person.fullName} skadon më ${longDate(row.expiresOn!)}`,
          body: expired
            ? `Skadoi më ${longDate(row.expiresOn!)}. Ngarkoni të renë te profili.`
            : 'Ngarkoni të renë para se të skadojë.',
          link: `/company/${person.id}/personal`,
        }),
      );
      if (ok) sent.push(key);
    }
    return sent;
  }

  private async carry(person: Person, today: string) {
    const year = Number(today.slice(0, 4));
    const from = `${year}-${LEAVE_SETTINGS.unusedReminder}`;
    const deadline = `${year}-${LEAVE_SETTINGS.carryDeadline}`;
    if (today < from || today > deadline) return null;
    const input = await this.data.inputFor(person.id);
    const { carry } = balance(input, year, today).annual;
    const unused = Math.round((carry.carriedIn - carry.carryUsed) * 10) / 10;
    if (unused <= 0) return null;
    const key = `carry:${person.id}:${year}`;
    const ok = await this.once(key, person.id, (tx) =>
      this.notifyPersonAndOwners(tx, person, {
        type: 'profile.carry_unused',
        title: `${person.fullName} ka ende ${daysWord(unused)} nga ${year - 1}`,
        body: `Duhen përdorur deri më ${longDate(deadline)}, përndryshe bien.`,
        link: `/company/${person.id}/pushimet`,
      }),
    );
    return ok ? key : null;
  }

  /** Runs `send` once per key, ever. */
  private async once(
    key: string,
    employeeId: number,
    send: (tx: Tx) => Promise<void>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const made = await tx.profileReminder.createMany({
        data: [{ key, employeeId }],
        skipDuplicates: true,
      });
      if (made.count === 0) return false;
      await send(tx);
      return true;
    });
  }

  private async notifyPersonAndOwners(
    tx: Tx,
    person: Person,
    input: { type: string; title: string; body: string; link: string },
  ) {
    const owners = await tx.user.findMany({
      where: { stockRole: StockRole.ADMIN, active: true },
      select: { id: true },
    });
    const ids = owners.map((o) => o.id);
    if (person.user?.active) ids.push(person.user.id);
    await this.notifications.notify(tx, ids, input);
  }
}

interface Person {
  id: number;
  fullName: string;
  user: { id: number; active: boolean } | null;
}
