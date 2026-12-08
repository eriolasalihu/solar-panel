import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

// Rule A-9: the personal number (and, in phase 3, the bank account) is
// stored encrypted with AES-256-GCM and shown masked. The key is
// PROFILE_DATA_KEY (32 bytes, base64), never in git. Stored form:
// "v1:<iv>:<tag>:<ciphertext>", each part base64.

const VERSION = 'v1';

export const PROFILE_KEY_MISSING =
  'Mungon çelësi i enkriptimit (PROFILE_DATA_KEY): numri personal nuk mund të ruhet.';

function keyFrom(raw: string | undefined): Buffer | null {
  const key = Buffer.from((raw ?? '').trim(), 'base64');
  return key.length === 32 ? key : null;
}

/** The key from the environment, or null when it is not set. */
export const profileKey = () => keyFrom(process.env.PROFILE_DATA_KEY);

export function encryptText(plain: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv, tag, data]
    .map((part) => (typeof part === 'string' ? part : part.toString('base64')))
    .join(':');
}

export function decryptText(stored: string, key: Buffer): string {
  const [version, iv, tag, data] = stored.split(':');
  if (version !== VERSION || !iv || !tag || !data) {
    throw new Error('Unknown encrypted value');
  }
  const decipher = createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(data, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

/** The last 4 characters, for "•••• 1234". */
export const last4 = (value: string) => value.replace(/\s+/g, '').slice(-4);
