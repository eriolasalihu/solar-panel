import { z } from 'zod';
import { formatNumber, parseDecimal } from '@/utils';

// Field rules shared by several forms. Number inputs are text fields, so
// these validate the typed string; the form converts it before sending.

/** An optional whole number: blank or digits. */
export const optionalCount = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\d+$/.test(v), { message: 'Një numër i plotë' });

/** A required whole number, at least `min` (0 or 1). */
export const count = (min: 0 | 1, requiredMessage = 'Shkruani sasinë') =>
  z
    .string()
    .trim()
    .min(1, requiredMessage)
    .refine((v) => /^\d+$/.test(v) && Number(v) >= min, {
      message: min === 1 ? 'Një numër i plotë mbi 0' : 'Një numër i plotë',
    });

// DateInput gives null when cleared, so dates are nullable here and the
// "required" check is a refine with its own message. The explicit `boolean`
// keeps TypeScript from narrowing the type to Date, so a form can start
// with the date empty.
export const requiredDate = (message: string) =>
  z
    .date()
    .nullable()
    .refine((d): boolean => d !== null, { message });

/** Free text up to `max` characters; blank allowed. */
export const optionalText = (max: number) =>
  z.string().max(max, `Maksimumi ${max} karaktere`);

/**
 * A decimal typed as text ("9 000", "0,085"), between `min` and `max`.
 * `required` is the message when blank.
 */
export const decimal = (
  { min, max }: { min: number; max: number },
  required = 'Shkruani një numër',
) =>
  z
    .string()
    .trim()
    .min(1, required)
    .refine((v) => parseDecimal(v) !== null, { message: 'Vetëm një numër' })
    .refine(
      (v) => {
        const value = parseDecimal(v) ?? NaN;
        return value >= min && value <= max;
      },
      {
        message: `Nga ${formatNumber(min, 3)} deri në ${formatNumber(max, 3)}`,
      },
    );

/**
 * An optional decimal typed as text: blank, or a number between `min` and
 * `max` (a whole one when `whole`).
 */
export const optionalDecimal = (
  { min, max }: { min: number; max: number },
  whole = false,
) =>
  z
    .string()
    .trim()
    .refine(
      (v) => {
        if (v === '') return true;
        const value = parseDecimal(v);
        return (
          value !== null &&
          value >= min &&
          value <= max &&
          (!whole || Number.isInteger(value))
        );
      },
      {
        message: `Bosh, ose ${whole ? 'një numër i plotë ' : ''}nga ${formatNumber(min, 3)} deri në ${formatNumber(max, 3)}`,
      },
    );
