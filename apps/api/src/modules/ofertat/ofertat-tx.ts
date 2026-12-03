/**
 * Ofertat's transactions run many sequential queries (an offer's lines, its
 * guard run, its trail). From Render (Frankfurt) every query to Neon (US
 * East) costs ~100 ms, so Prisma's 5 s default is not enough; the same
 * allowance as Terreni's heavier writes.
 */
export const OFERTAT_TX = { timeout: 30_000, maxWait: 10_000 };
