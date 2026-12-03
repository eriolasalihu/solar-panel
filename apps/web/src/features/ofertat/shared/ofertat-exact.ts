// Exact numbers for the offer engine (spec rule B-6: never floats for
// money, exact decimals for percentages and electrical values).
//
// A Q is a fraction of two BigInts, always reduced, denominator > 0. Every
// formula of the engine runs on Q, so a check on a boundary (margin exactly
// 20.0%, DC/AC exactly 1.10, Voc exactly at the inverter's maximum) gives
// the same answer in Node and in the browser. Rounding happens only where
// the spec says (cents, €100, €1) and for display.
//
// Shared file: canonical in the API, copied byte for byte into the web app
// (see shared-files.ts).

const gcd = (a: bigint, b: bigint): bigint => {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
};

/** A plain decimal as typed or stored: 52, -0.25, "1100", "0.068". */
export type DecInput = number | string | bigint | Q;

export class Q {
  readonly n: bigint;
  readonly d: bigint;

  private constructor(num: bigint, den: bigint) {
    if (den === 0n) throw new RangeError('Q: division by zero');
    const n = den < 0n ? -num : num;
    const d = den < 0n ? -den : den;
    const g = gcd(n, d) || 1n;
    this.n = n / g;
    this.d = d / g;
  }

  static readonly ZERO = new Q(0n, 1n);
  static readonly ONE = new Q(1n, 1n);

  static frac(n: bigint | number, d: bigint | number = 1n): Q {
    return new Q(BigInt(n), BigInt(d));
  }

  /** From a decimal written in base 10. Numbers go through their shortest
   *  text form, so 0.68 is exactly 68/100, never the float under it. */
  static of(x: DecInput): Q {
    if (x instanceof Q) return x;
    if (typeof x === 'bigint') return new Q(x, 1n);
    if (typeof x === 'number' && !Number.isFinite(x)) {
      throw new RangeError(`Q: not a finite number: ${x}`);
    }
    const text = String(x).trim();
    const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(text);
    if (!m || (m[2] === '' && (m[3] ?? '') === '')) {
      throw new RangeError(`Q: not a decimal: "${text}"`);
    }
    const [, sign, whole, frac = '', exp = '0'] = m;
    let n = BigInt(`${whole || '0'}${frac}`);
    let d = 10n ** BigInt(frac.length);
    const e = Number(exp);
    if (e > 0) n *= 10n ** BigInt(e);
    if (e < 0) d *= 10n ** BigInt(-e);
    return new Q(sign === '-' ? -n : n, d);
  }

  /** Q.of, or null for null/undefined/'' (missing data stays missing). */
  static maybe(x: DecInput | null | undefined): Q | null {
    if (x === null || x === undefined || x === '') return null;
    return Q.of(x);
  }

  add(o: DecInput): Q {
    const b = Q.of(o);
    return new Q(this.n * b.d + b.n * this.d, this.d * b.d);
  }
  sub(o: DecInput): Q {
    const b = Q.of(o);
    return new Q(this.n * b.d - b.n * this.d, this.d * b.d);
  }
  mul(o: DecInput): Q {
    const b = Q.of(o);
    return new Q(this.n * b.n, this.d * b.d);
  }
  div(o: DecInput): Q {
    const b = Q.of(o);
    if (b.n === 0n) throw new RangeError('Q: division by zero');
    return new Q(this.n * b.d, this.d * b.n);
  }
  neg(): Q {
    return new Q(-this.n, this.d);
  }
  abs(): Q {
    return this.n < 0n ? this.neg() : this;
  }

  cmp(o: DecInput): -1 | 0 | 1 {
    const b = Q.of(o);
    const l = this.n * b.d;
    const r = b.n * this.d;
    return l < r ? -1 : l > r ? 1 : 0;
  }
  lt(o: DecInput) {
    return this.cmp(o) < 0;
  }
  lte(o: DecInput) {
    return this.cmp(o) <= 0;
  }
  gt(o: DecInput) {
    return this.cmp(o) > 0;
  }
  gte(o: DecInput) {
    return this.cmp(o) >= 0;
  }
  eq(o: DecInput) {
    return this.cmp(o) === 0;
  }
  isZero() {
    return this.n === 0n;
  }
  isNeg() {
    return this.n < 0n;
  }

  /** Largest whole number ≤ this. */
  floor(): bigint {
    const q = this.n / this.d;
    return this.n < 0n && q * this.d !== this.n ? q - 1n : q;
  }
  /** Smallest whole number ≥ this. */
  ceil(): bigint {
    const q = this.n / this.d;
    return this.n > 0n && q * this.d !== this.n ? q + 1n : q;
  }
  /** Nearest whole number, halves away from zero (0.5 → 1, -0.5 → -1). */
  round(): bigint {
    const twice = this.abs().mul(2n);
    const r = (twice.n + twice.d) / (2n * twice.d);
    return this.n < 0n ? -r : r;
  }

  /** Nearest whole number as a JS number (for cents, counts). */
  roundInt(): number {
    return Number(this.round());
  }
  floorInt(): number {
    return Number(this.floor());
  }
  ceilInt(): number {
    return Number(this.ceil());
  }

  /** Rounded to `dp` decimals, halves away from zero, as a Q. */
  roundTo(dp: number): Q {
    const scale = 10n ** BigInt(dp);
    return new Q(this.mul(scale).round(), scale);
  }

  /** Approximate JS number: display and tests only, never for a check. */
  toNumber(): number {
    return Number(this.n) / Number(this.d);
  }

  /** Fixed decimals, halves away from zero, no grouping: "1029.60". */
  toFixed(dp: number): string {
    const scale = 10n ** BigInt(dp);
    const r = this.mul(scale).round();
    const neg = r < 0n;
    const digits = (neg ? -r : r).toString().padStart(dp + 1, '0');
    const whole = dp ? digits.slice(0, -dp) : digits;
    const frac = dp ? `.${digits.slice(-dp)}` : '';
    return `${neg ? '-' : ''}${whole}${frac}`;
  }

  toString(): string {
    return this.d === 1n ? this.n.toString() : `${this.n}/${this.d}`;
  }

  static min(a: Q, b: Q): Q {
    return a.lte(b) ? a : b;
  }
  static max(a: Q, b: Q): Q {
    return a.gte(b) ? a : b;
  }
  static sum(xs: Q[]): Q {
    return xs.reduce((acc, x) => acc.add(x), Q.ZERO);
  }
}
