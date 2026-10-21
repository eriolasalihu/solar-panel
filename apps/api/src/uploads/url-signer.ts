import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';

// Signed links for files that <img src> must load without the login token
// (project files, product photos). The signature is an HMAC (JWT_SECRET) of
// "{purpose}:{id}:{exp}", so a link for one thing never opens another.
@Injectable()
export class UrlSigner {
  private readonly secret: string;

  constructor(config: ConfigService) {
    this.secret = config.getOrThrow<string>('JWT_SECRET');
  }

  /**
   * An expiry `ttlSeconds` from now, rounded up to `roundSeconds`, so the
   * same file keeps the same URL for a while and the browser can cache it.
   */
  expiry(ttlSeconds: number, roundSeconds = 3600) {
    return (
      Math.ceil((Date.now() / 1000 + ttlSeconds) / roundSeconds) * roundSeconds
    );
  }

  /** "exp=…&sig=…" for a query string. */
  query(purpose: string, id: number, exp: number) {
    return `exp=${exp}&sig=${this.sign(purpose, id, exp)}`;
  }

  verify(
    purpose: string,
    id: number,
    exp: string | undefined,
    sig: string | undefined,
  ) {
    if (!exp || !sig || !/^\d{1,12}$/.test(exp) || !/^[0-9a-f]{64}$/.test(sig))
      return false;
    if (Number(exp) < Date.now() / 1000) return false;
    const expected = Buffer.from(this.sign(purpose, id, Number(exp)), 'hex');
    return timingSafeEqual(expected, Buffer.from(sig, 'hex'));
  }

  private sign(purpose: string, id: number, exp: number) {
    return createHmac('sha256', this.secret)
      .update(`${purpose}:${id}:${exp}`)
      .digest('hex');
  }
}
