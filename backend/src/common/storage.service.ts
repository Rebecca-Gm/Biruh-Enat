import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';

/** Stores already-encrypted blobs under random names. Original file names are never stored. */
@Injectable()
export class StorageService {
  private dir = path.resolve(process.env.UPLOAD_DIR || './uploads');

  async save(blob: Buffer): Promise<string> {
    await fs.mkdir(this.dir, { recursive: true });
    const key = randomBytes(16).toString('hex') + '.bin';
    await fs.writeFile(path.join(this.dir, key), blob, { mode: 0o600 });
    return key;
  }

  async read(key: string): Promise<Buffer> {
    return fs.readFile(path.join(this.dir, path.basename(key)));
  }

  async remove(key: string): Promise<void> {
    await fs.rm(path.join(this.dir, path.basename(key)), { force: true });
  }
}
