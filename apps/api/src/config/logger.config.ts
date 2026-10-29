import { randomUUID } from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import type { Params } from 'nestjs-pino';

// Structured logs (pino): one JSON line per event, so Render's log search can
// filter by field (reqId, userId, statusCode, ...) instead of guessing text.
// In development the same lines are printed readably by pino-pretty.
//
// Every request gets an id (X-Request-Id). It is on every log line written
// while that request runs and is sent back in the response header, so an
// error a user reports can be matched to the server's log.

type Req = IncomingMessage & { id?: string; user?: { sub?: number } };

/** A client-sent id is accepted only if sane, so junk can't ride into logs. */
const SAFE_REQUEST_ID = /^[\w.-]{1,64}$/;

// Never written to the logs: passwords, PINs, tokens, login headers.
const REDACT = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.currentPassword',
  '*.newPassword',
  '*.pin',
  '*.accessToken',
  '*.token',
];

// The live field updates stream takes its token in the URL (?token=...):
// EventSource can't send headers. Keep it out of the logs.
const hideTokens = (url = '') =>
  url.replace(/([?&]token=)[^&]*/g, '$1[Redacted]');

export function loggerConfig(env: NodeJS.ProcessEnv = process.env): Params {
  const production = env.NODE_ENV === 'production';
  const test = env.NODE_ENV === 'test';
  return {
    pinoHttp: {
      level: env.LOG_LEVEL || (test ? 'silent' : production ? 'info' : 'debug'),
      redact: { paths: REDACT, censor: '[Redacted]' },
      genReqId: (req: Req, res: ServerResponse) => {
        const incoming = req.headers['x-request-id'];
        const id =
          typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming)
            ? incoming
            : randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      // Who made the request, once AuthGuard has checked the token.
      customProps: (req: Req) =>
        req.user?.sub ? { userId: req.user.sub } : {},
      serializers: {
        req: (req: Req & { method?: string; url?: string }) => ({
          id: req.id,
          method: req.method,
          url: hideTokens(req.url),
        }),
        res: (res: ServerResponse) => ({ statusCode: res.statusCode }),
      },
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500
          ? 'error'
          : res.statusCode >= 400
            ? 'warn'
            : 'info',
      // The uptime pings and the docs' files would only be noise.
      autoLogging: {
        ignore: (req) => /^\/(health)?$|^\/docs/.test(req.url ?? ''),
      },
      transport:
        production || test
          ? undefined
          : {
              target: 'pino-pretty',
              options: { singleLine: true, ignore: 'pid,hostname' },
            },
    },
  };
}
