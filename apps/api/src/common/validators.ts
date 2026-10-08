import { ValidateIf } from 'class-validator';

/**
 * Like @IsOptional(), but only for a field that is left out. An explicit
 * `null` is still validated (and rejected), so it never reaches a column that
 * can't be NULL. Keep plain @IsOptional() for fields that may be cleared.
 */
export const IsOptionalNotNull = () =>
  ValidateIf((_, value) => value !== undefined);
