import { BadRequestException } from '@nestjs/common';

// Helpers for query-string filters (?status=...&partnerId=...), which arrive
// as strings and aren't checked by the DTO validation.

/** Checks a value against an enum, or throws a readable 400. */
export const parseEnum = <T extends string>(
  name: string,
  value: string | undefined,
  allowed: Record<string, T>,
): T | undefined => {
  if (value === undefined || value === '') return undefined;
  if (!Object.values(allowed).includes(value as T)) {
    throw new BadRequestException(
      `${name} duhet të jetë një nga: ${Object.values(allowed).join(', ')}`,
    );
  }
  return value as T;
};

/** "12" -> 12, or a readable 400 for anything that isn't a whole number. */
export const parseWholeNumber = (name: string, value?: string) => {
  if (value === undefined || value === '') return undefined;
  const n = Number(value);
  // Ids are 32-bit in PostgreSQL; anything bigger would crash the query.
  if (!Number.isInteger(n) || Math.abs(n) > 2_147_483_647) {
    throw new BadRequestException(`${name} duhet të jetë numër i plotë`);
  }
  return n;
};

/** "true"/"false" -> boolean, undefined when not sent. */
export const parseBoolean = (name: string, value?: string) => {
  if (value === undefined || value === '') return undefined;
  if (value !== 'true' && value !== 'false') {
    throw new BadRequestException(`${name} duhet të jetë true ose false`);
  }
  return value === 'true';
};
