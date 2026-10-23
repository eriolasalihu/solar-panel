import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';

const MAX_TRIES = 5;
const WINDOW_MS = 60_000;
const TOO_MANY = 'Shumë përpjekje. Provoni përsëri pas një minute.';

// The two public logins (email + password, phone + PIN): 5 tries a minute,
// counted per address *and* per account typed, so one person's typos don't
// lock out the whole office behind the same IP.
// req.ip is the connection's address, not X-Forwarded-For: a header the
// caller writes would let a guesser pick a fresh "IP" for every try.
// Kept in memory, which is right for the one Render instance; a restart
// simply forgets the counts.
@Injectable()
export class LoginThrottlerGuard implements CanActivate {
  private readonly tries = new Map<
    string,
    { count: number; resetAt: number }
  >();

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const body = (req.body ?? {}) as { email?: unknown; phone?: unknown };
    const account = String(body.email ?? body.phone ?? '')
      .trim()
      .toLowerCase();
    const key = `${req.ip}|${account}`;
    const now = Date.now();

    // Drop finished windows so the map can't grow without end.
    for (const [k, v] of this.tries) if (v.resetAt <= now) this.tries.delete(k);

    const entry = this.tries.get(key) ?? { count: 0, resetAt: now + WINDOW_MS };
    entry.count += 1;
    this.tries.set(key, entry);
    if (entry.count > MAX_TRIES) {
      throw new HttpException(TOO_MANY, HttpStatus.TOO_MANY_REQUESTS);
    }
    return true;
  }
}
