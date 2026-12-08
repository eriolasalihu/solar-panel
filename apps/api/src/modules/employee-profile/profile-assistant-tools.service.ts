import { BadRequestException, Injectable } from '@nestjs/common';
import { ContractKind, EmployeeStatus } from '@prisma/client';
import { kosovoDay } from '../../common/kosovo-time';
import { PrismaService } from '../../database/prisma.service';
import { profileCan, viewerOf } from './employee-profile.access';
import { EmployeeProfileService } from './employee-profile.service';
import { balance } from './engine/leave-engine';
import { currentContract, daysUntil } from './engine/profile-engine';
import { dayOf, LeaveData } from './leave-data';

// Spec 10 and rule A-10: the assistant's tools for "sa ditë pushim i kanë
// mbetur Agonit?" and "kur mbaron kontrata e …?". The chat is not connected
// yet (as with Financa's tools); these run today behind the profile's
// rights, person by person, so the assistant never says more than the one
// asking may see on the profile itself. No salary tool exists (A-4).

export const PROFILE_ASSISTANT_TOOLS = [
  {
    name: 'leave_left',
    description:
      'Sa ditë pushim vjetor i kanë mbetur një personi këtë vit (të përdorura, të mbetura, në pritje). Opsionale: emri i personit.',
    input: { person: 'string?' },
  },
  {
    name: 'contract_end',
    description:
      'Kur mbaron kontrata e një personi dhe sa ditë kanë mbetur (edhe puna provuese). Opsionale: emri i personit.',
    input: { person: 'string?' },
  },
] as const;

export type ProfileToolName = (typeof PROFILE_ASSISTANT_TOOLS)[number]['name'];

/** Case and accent blind: "agon" finds "Agon Krasniqi", "erze" finds "Erzë". */
const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

@Injectable()
export class ProfileAssistantToolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profile: EmployeeProfileService,
    private readonly data: LeaveData,
  ) {}

  /** Every login may call both; each answer is cut to its rights. */
  toolsFor() {
    return PROFILE_ASSISTANT_TOOLS;
  }

  async run(userId: number, name: string, input: Record<string, unknown>) {
    const tool = PROFILE_ASSISTANT_TOOLS.find((t) => t.name === name);
    if (!tool) throw new BadRequestException('Mjeti nuk njihet');
    const person =
      typeof input.person === 'string' && input.person.trim()
        ? input.person
        : undefined;
    return tool.name === 'leave_left'
      ? this.leaveLeft(userId, person)
      : this.contractEnd(userId, person);
  }

  /** The active people this login may ask about for one right. */
  private async people(
    userId: number,
    right: 'seeLeave' | 'seeContract',
    query?: string,
  ) {
    const user = await this.profile.userOf(userId);
    const all = await this.prisma.employee.findMany({
      where: { status: EmployeeStatus.AKTIV },
      select: { id: true, fullName: true },
      orderBy: { fullName: 'asc' },
    });
    const q = query ? fold(query) : null;
    return all.filter(
      (p) =>
        profileCan(viewerOf(user, p.id))[right] &&
        (!q || fold(p.fullName).includes(q)),
    );
  }

  private async leaveLeft(userId: number, query?: string) {
    const today = kosovoDay(new Date());
    const year = Number(today.slice(0, 4));
    const people = await this.people(userId, 'seeLeave', query);
    const holidays = await this.data.holidays();
    return Promise.all(
      people.map(async (p) => {
        const b = balance(
          await this.data.inputFor(p.id, holidays),
          year,
          today,
        );
        return {
          person: p.fullName,
          year,
          totalDays: b.annual.total,
          usedDays: b.annual.used,
          leftDays: b.annual.left,
          pendingDays: b.annual.pending,
          sickDays: b.sick.used,
          link: `/company/${p.id}/pushimet`,
        };
      }),
    );
  }

  private async contractEnd(userId: number, query?: string) {
    const today = kosovoDay(new Date());
    const people = await this.people(userId, 'seeContract', query);
    const contracts = await this.prisma.employmentContract.findMany({
      where: {
        employeeId: { in: people.map((p) => p.id) },
        cancelledAt: null,
        kind: ContractKind.CONTRACT,
      },
      select: {
        id: true,
        employeeId: true,
        kind: true,
        type: true,
        startsOn: true,
        endsOn: true,
        probationEndsOn: true,
        cancelledAt: true,
      },
    });
    return people.map((p) => {
      const current = currentContract(
        contracts
          .filter((c) => c.employeeId === p.id)
          .map((c) => ({
            ...c,
            startsOn: dayOf(c.startsOn),
            endsOn: c.endsOn && dayOf(c.endsOn),
            probationEndsOn: c.probationEndsOn && dayOf(c.probationEndsOn),
          })),
      );
      return {
        person: p.fullName,
        hasContract: Boolean(current),
        type: current?.type ?? null,
        endsOn: current?.endsOn ?? null,
        daysLeft: current?.endsOn ? daysUntil(today, current.endsOn) : null,
        probationEndsOn: current?.probationEndsOn ?? null,
        link: `/company/${p.id}/punesimi`,
      };
    });
  }
}
