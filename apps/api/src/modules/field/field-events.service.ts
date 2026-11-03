import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { FieldPhaseKey } from '@prisma/client';
import { Observable, Subject, filter } from 'rxjs';
import { UrlSigner } from '../../integrations/storage/url-signer';

export type FieldEventType =
  'report.submitted' | 'report.reviewed' | 'phase.updated' | 'plan.updated';

export interface FieldEvent {
  type: FieldEventType;
  projectId: number;
  reportId?: number;
  phase?: FieldPhaseKey;
}

const TOKEN_PURPOSE = 'field-events';
export const STREAM_TOKEN_SECONDS = 60;

// Live updates for the field screens (GET /field/events, Server-Sent
// Events). Everything that changes field data calls emit() after its
// transaction commits; each open stream filters what its user may see
// (staff: everything; field workers: their assigned projects only).
//
// EventSource can't send the Authorization header, so the stream opens with
// a short-lived token from POST /field/events/token: "{userId}.{exp}.{sig}",
// an HMAC with its own purpose, valid 60 s and only for opening this stream
// (it is not a login token and is refused everywhere else).
@Injectable()
export class FieldEventsService implements OnModuleDestroy {
  private readonly events = new Subject<FieldEvent>();

  constructor(private readonly signer: UrlSigner) {}

  emit(event: FieldEvent) {
    this.events.next(event);
  }

  /** The events of the projects `allowed` says yes to. */
  stream(allowed: (projectId: number) => boolean): Observable<FieldEvent> {
    return this.events.pipe(filter((e) => allowed(e.projectId)));
  }

  // ---------- Stream tokens ----------

  issueToken(userId: number) {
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
