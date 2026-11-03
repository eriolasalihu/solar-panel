import type { INestApplication } from '@nestjs/common';
import compression from 'compression';
import type { Request } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';

/**
 * The HTTP hardening every request goes through, before any controller:
 *
 * - helmet: the standard security headers (no MIME sniffing, no framing,
 *   strict referrer, HSTS). Cross-origin resource policy is "cross-origin"
 *   because the web app (another origin) shows our photos and PDFs.
 * - compression: gzip for JSON, except the live updates stream, which must
 *   reach the browser event by event.
 * - rate limit: a ceiling per address, against floods and scripts. Generous,
 *   because a whole office can share one address. Logins have their own,
 *   much stricter limit (LoginThrottlerGuard).
 */
export function applyHttpSecurity(
  app: INestApplication,
  options: { production: boolean; rateLimitMax: number },
) {
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'no-referrer' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          // The API docs page (Swagger UI) sets some styles inline.
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
          // Off: it would make browsers load the docs' files over https,
          // which localhost doesn't serve. Render is https-only anyway.
          upgradeInsecureRequests: null,
        },
      },
    }),
  );

  app.use(
    compression({
      filter: (req: Request, res) =>
        !isEventStream(req) && compression.filter(req, res),
    }),
  );

  if (options.production) {
    app.use(
      rateLimit({
        windowMs: 5 * 60_000,
        limit: options.rateLimitMax,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        // Render checks /health often; never limit it.
        skip: (req) => req.path === '/health',
        // Same shape as every other error the API returns.
        message: {
          statusCode: 429,
          message: 'Shumë kërkesa. Provoni përsëri pas pak minutash.',
          error: 'Too Many Requests',
        },
      }),
    );
  }
}

const isEventStream = (req: Request) =>
  (req.headers.accept ?? '').includes('text/event-stream');
