import { timingSafeEqual } from 'crypto';
import { NextFunction, Request, Response } from 'express';

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * HTTP Basic auth: the browser asks for a user name and password before
 * showing the page. Used in front of the API docs, which are not behind the
 * app's own login. The comparison takes the same time whatever is typed, so
 * the password can't be guessed one character at a time.
 */
export function basicAuth(user: string, password: string, realm: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const [scheme, encoded] = (req.headers.authorization ?? '').split(' ');
    if (scheme === 'Basic' && encoded) {
      const decoded = Buffer.from(encoded, 'base64').toString();
      const colon = decoded.indexOf(':');
      if (
        colon > 0 &&
        same(decoded.slice(0, colon), user) &&
        same(decoded.slice(colon + 1), password)
      ) {
        return next();
      }
    }
    res.setHeader(
      'WWW-Authenticate',
      `Basic realm="${realm}", charset="UTF-8"`,
    );
    res.status(401).send('Authentication required');
  };
}
