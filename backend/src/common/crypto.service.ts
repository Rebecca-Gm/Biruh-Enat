import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

function loadKey(name: string): Buffer {
  const v = process.env[name];
  if (!v || !/^[0-9a-fA-F]{64}$/.test(v)) {
    throw new Error(`${name} must be 64 hex characters. Run: npm run setup:env`);
  }
  return Buffer.from(v, 'hex');
}

/** AES-256-GCM, fresh random 12-byte nonce per operation. Separate keys for data and files. */
@Injectable()
export class CryptoService {
  private dataKey = loadKey('DATA_KEY');
  private fileKey = loadKey('EVIDENCE_KEY');

  private enc(key: Buffer, plain: Buffer): Buffer {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', key, iv);
    const ct = Buffer.concat([c.update(plain), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), ct]);
  }

  private dec(key: Buffer, blob: Buffer): Buffer {
    const iv = blob.subarray(0, 12);
    const tag = blob.subarray(12, 28);
    const ct = blob.subarray(28);
    const d = createDecipheriv('aes-256-gcm', key, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(ct), d.final()]);
  }

  encryptText(s: string | null | undefined): string | null {
    if (s === null || s === undefined || s === '') return null;
    return this.enc(this.dataKey, Buffer.from(s, 'utf8')).toString('base64');
  }

  decryptText(s: string | null | undefined): string | null {
    if (!s) return null;
    return this.dec(this.dataKey, Buffer.from(s, 'base64')).toString('utf8');
  }

  encryptBuffer(b: Buffer): Buffer {
    return this.enc(this.fileKey, b);
  }

  decryptBuffer(b: Buffer): Buffer {
    return this.dec(this.fileKey, b);
  }

  sha256(b: Buffer): string {
    return createHash('sha256').update(b).digest('hex');
  }
}
