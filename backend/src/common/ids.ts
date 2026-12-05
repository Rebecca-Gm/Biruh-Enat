import { randomBytes } from 'crypto';

// 32 unambiguous characters (no I, L, O, U). 256 % 32 === 0, so no modulo bias.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function randomChars(n: number): string {
  const bytes = randomBytes(n);
  let out = '';
  for (let i = 0; i < n; i++) out += ALPHABET[bytes[i] % 32];
  return out;
}

/** Non-sequential public reference, e.g. BE-7K2M-4Q9X (40 random bits; not a secret). */
export function newReference(): string {
  return `BE-${randomChars(4)}-${randomChars(4)}`;
}

/** Tracking secret: 20 chars x 5 bits = 100 bits of entropy (>= 80 required). */
export function newSecret(): string {
  return [0, 1, 2, 3].map(() => randomChars(5)).join('-');
}

export function normalizeCode(v: string): string {
  return (v || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
}

export function normalizeReference(v: string): string {
  const n = normalizeCode(v);
  if (n.startsWith('BE') && n.length === 10) return `BE-${n.slice(2, 6)}-${n.slice(6)}`;
  return n; // will simply not match anything
}
