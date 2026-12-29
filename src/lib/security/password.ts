// Password hashing for the MySQL account backend.
// Location: src/lib/security/password.ts
//
// scrypt via Node crypto (no new dependency). Stored format:
//   scrypt$N$r$p$saltB64$hashB64
// Legacy rows created before this fix hold the plaintext password in
// the same column; verifyPassword() still matches those (constant
// time) so the login route can rehash them on first successful
// sign-in, after which plaintext is never compared again.

import { createHash, randomBytes, scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number }
) => Promise<Buffer>;

const N = 16384;
const R = 8;
const P = 1;
const SALT_BYTES = 16;
const KEY_BYTES = 64;
const MAXMEM = 64 * 1024 * 1024;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scryptAsync(password, salt, KEY_BYTES, {
    N,
    r: R,
    p: P,
    maxmem: MAXMEM,
  });
  return ['scrypt', N, R, P, salt.toString('base64'), derived.toString('base64')].join('$');
}

export function isScryptHash(stored: string): boolean {
  return typeof stored === 'string' && stored.startsWith('scrypt$');
}

/** True when the stored value is a legacy plaintext password. */
export function needsPasswordRehash(stored: string): boolean {
  return !isScryptHash(stored);
}

function parseScryptHash(stored: string) {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return null;
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  // Bound parameters so a crafted stored value cannot force huge work.
  if (
    !Number.isInteger(n) || n < 1024 || n > 1048576 || (n & (n - 1)) !== 0 ||
    !Number.isInteger(r) || r < 1 || r > 32 ||
    !Number.isInteger(p) || p < 1 || p > 16
  ) {
    return null;
  }
  const salt = Buffer.from(parts[4], 'base64');
  const hash = Buffer.from(parts[5], 'base64');
  if (salt.length < 8 || salt.length > 64 || hash.length < 16 || hash.length > 128) {
    return null;
  }
  return { n, r, p, salt, hash };
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (typeof stored !== 'string' || stored === '') return false;

  if (!isScryptHash(stored)) {
    // Legacy plaintext row. Compare digests so the check is constant
    // time and does not leak length. Caller must rehash on success.
    const candidate = createHash('sha256').update(password).digest();
    const expected = createHash('sha256').update(stored).digest();
    return timingSafeEqual(candidate, expected);
  }

  const parsed = parseScryptHash(stored);
  if (!parsed) return false;
  try {
    const derived = await scryptAsync(password, parsed.salt, parsed.hash.length, {
      N: parsed.n,
      r: parsed.r,
      p: parsed.p,
      maxmem: MAXMEM,
    });
    return derived.length === parsed.hash.length && timingSafeEqual(derived, parsed.hash);
  } catch {
    return false;
  }
}

// Well-formed hash of no real password, used to spend comparable time
// when the account does not exist (blunts timing enumeration).
export const DUMMY_PASSWORD_HASH =
  'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' +
  'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';
