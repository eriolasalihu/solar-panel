import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UserKind } from '@prisma/client';
import { Request, Response } from 'express';
import { ACCOUNT_INACTIVE } from '../../middlewares/auth/auth.guard';
import { PrismaService } from '../../database/prisma.service';
import { FieldEventsService } from './field-events.service';

const HEARTBEAT_MS = 25_000;
const MAX_STREAMS_PER_USER = 20;

// One open GET /field/events: writes the events this user may see as
// "event: report.submitted\ndata: {projectId, reportId, phase}\n\n" and a
// heartbeat comment every 25 s. For a field worker the assigned projects
// (and the account's active flag) are read again with every heartbeat, so a
// change of assignment applies within 25 s and a deactivation closes it.
@Injectable()
export class FieldStreamService {
  private readonly streams = new Map<number, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: FieldEventsService,
  ) {}

  async open(userId: number, req: Request, res: Response) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { kind: true, active: true },
    });
    if (!user) throw new UnauthorizedException('Përdoruesi nuk u gjet');
    if (!user.active) throw new ForbiddenException(ACCOUNT_INACTIVE);
    if ((this.streams.get(userId) ?? 0) >= MAX_STREAMS_PER_USER) {
      throw new HttpException(
        'Shumë lidhje të hapura njëkohësisht. Mbyllni disa skeda dhe provoni përsëri.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const worker = user.kind === UserKind.FIELD_WORKER;
    let allowed = worker ? await this.assigned(userId) : null;

    this.streams.set(userId, (this.streams.get(userId) ?? 0) + 1);
    res.status(200);
    res.set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    res.write('retry: 5000\n\n: connected\n\n');

    const subscription = this.events
      .stream((projectId) => allowed === null || allowed.has(projectId))
      .subscribe((e) => {
        const data: Record<string, unknown> = { projectId: e.projectId };
        if (e.reportId !== undefined) data.reportId = e.reportId;
        if (e.phase !== undefined) data.phase = e.phase;
        res.write(`event: ${e.type}\ndata: ${JSON.stringify(data)}\n\n`);
      });

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      clearInterval(heartbeat);
      subscription.unsubscribe();
      const n = (this.streams.get(userId) ?? 1) - 1;
      if (n <= 0) this.streams.delete(userId);
      else this.streams.set(userId, n);
      if (!res.writableEnded) res.end();
    };
    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
      void this.prisma.user
        .findUnique({ where: { id: userId }, select: { active: true } })
        .then(async (u) => {
          if (!u || !u.active) return close();
          if (worker) allowed = await this.assigned(userId);
        })
        .catch(() => undefined);
    }, HEARTBEAT_MS);
    req.on('close', close);
    res.on('error', close);
  }

  private async assigned(userId: number) {
    const rows = await this.prisma.fieldAssignment.findMany({
      where: { userId },
      select: { projectId: true },
    });
    return new Set(rows.map((r) => r.projectId));
  }
}
