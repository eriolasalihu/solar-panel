import { Request, Response } from 'express';
import { basicAuth } from './basic-auth';

const call = (authorization?: string) => {
  const req = { headers: { authorization } } as Request;
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    setHeader(name: string, value: string) {
      this.headers[name] = value;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    send() {
      return this;
    },
  };
  const next = jest.fn();
  basicAuth('docs', 'a-long-docs-password', 'API docs')(
    req,
    res as unknown as Response,
    next,
  );
  return { res, next };
};

const basic = (user: string, password: string) =>
  `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`;

describe('basicAuth', () => {
  it('lets the right user and password through', () => {
    const { res, next } = call(basic('docs', 'a-long-docs-password'));
    expect(next).toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
  });

  it('asks for a password when none is sent', () => {
    const { res, next } = call();
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(401);
    expect(res.headers['WWW-Authenticate']).toContain('Basic realm="API docs"');
  });

  it.each([
    ['a wrong password', basic('docs', 'wrong')],
    ['a wrong user', basic('admin', 'a-long-docs-password')],
    ['a password that only starts right', basic('docs', 'a-long')],
    ['another scheme', 'Bearer a-long-docs-password'],
    ['garbage', 'Basic !!!'],
  ])('refuses %s', (_case, header) => {
    const { res, next } = call(header);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(401);
  });

  it('accepts a password containing a colon', () => {
    const req = basic('docs', 'a:b');
    const res = {
      setHeader: jest.fn(),
      status: jest.fn(() => res),
      send: jest.fn(),
    };
    const next = jest.fn();
    basicAuth('docs', 'a:b', 'x')(
      { headers: { authorization: req } } as Request,
      res as unknown as Response,
      next,
    );
    expect(next).toHaveBeenCalled();
  });
});
