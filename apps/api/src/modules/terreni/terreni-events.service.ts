import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Observable, Subject, filter } from 'rxjs';
import { UrlSigner } from '../../integrations/storage/url-signer';
import type { StreamToken, TerreniEvent } from './shared/terreni-types';

const TOKEN_PURPOSE = 'terreni-events';
export const STREAM_TOKEN_SECONDS = 60;

// Live updates for the Terreni screens (GET /terreni/events, Server-Sent
// Events): whatever changes Terreni data calls emit() after its
// transaction commits; each open stream filters what its user may see
// (staff: everything; a reporter: the project he is a member of).
//
// EventSource cannot send the Authorization header, so the stream opens
// with a short-lived token from POST /terreni/events/token:
// "{userId}.{exp}.{sig}", an HMAC with its own purpose, valid 60 s and
// only for opening this stream (refused everywhere else).
@Injectable()
export class TerreniEventsService implements OnModuleDestroy {
  private readonly events = new Subject<TerreniEvent>();

  constructor(private readonly signer: UrlSigner) {}

  emit(event: TerreniEvent) {
    this.events.next(event);
  }

  /** The events of the projects `allowed` says yes to. */
  stream(allowed: (projectId: number) => boolean): Observable<TerreniEvent> {
    return this.events.pipe(filter((e) => allowed(e.projectId)));
  }

  issueToken(userId: number): StreamToken {
    const exp = this.signer.expiry(STREAM_TOKEN_SECONDS, 1);
    const sig = new URLSearchParams(
      this.signer.query(TOKEN_PURPOSE, userId, exp),
    ).get('sig');
    return {
      token: `${userId}.${exp}.${sig}`,
      expiresIn: STREAM_TOKEN_SECONDS,
    };
  }

  /** The user id the token was issued to, or null. */
  verifyToken(token: string | undefined): number | null {
    const match = /^(\d{1,10})\.(\d{1,12})\.([0-9a-f]{64})$/.exec(token ?? '');
    if (!match) return null;
    const userId = Number(match[1]);
    return this.signer.verify(TOKEN_PURPOSE, userId, match[2], match[3])
      ? userId
      : null;
  }

  onModuleDestroy() {
    this.events.complete();
  }
}
