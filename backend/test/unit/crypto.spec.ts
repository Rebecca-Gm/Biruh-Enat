import { randomBytes } from 'crypto';

process.env.DATA_KEY = randomBytes(32).toString('hex');
process.env.EVIDENCE_KEY = randomBytes(32).toString('hex');

import { CryptoService } from '../../src/common/crypto.service';
import { createHash } from 'crypto';

describe('CryptoService', () => {
  const c = new CryptoService();

  it('round-trips text and never stores plaintext', () => {
    const enc = c.encryptText('fictional description');
    expect(enc).not.toContain('fictional');
    expect(c.decryptText(enc)).toBe('fictional description');
  });

  it('uses a fresh nonce each time', () => {
    expect(c.encryptText('same')).not.toBe(c.encryptText('same'));
  });

  it('detects tampering', () => {
    const blob = c.encryptBuffer(Buffer.from('abc'));
    blob[blob.length - 1] ^= 1;
    expect(() => c.decryptBuffer(blob)).toThrow();
  });

  it('sha256 matches node crypto', () => {
    const b = Buffer.from('hello');
    expect(c.sha256(b)).toBe(createHash('sha256').update(b).digest('hex'));
  });
});
