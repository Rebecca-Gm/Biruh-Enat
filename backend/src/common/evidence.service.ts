import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CryptoService } from './crypto.service';
import { StorageService } from './storage.service';

export type SniffedType = 'image/png' | 'image/jpeg' | 'application/pdf' | 'text/plain';

export function sniffType(b: Buffer): SniffedType | null {
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 4 && b.subarray(0, 4).toString('latin1') === '%PDF') return 'application/pdf';
  const head = b.subarray(0, 1000);
  if (head.length > 0 && !head.includes(0)) return 'text/plain';
  return null;
}

// Standard harmless antivirus test string. Replace/extend with ClamAV for a real deployment.
const EICAR = 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE';

@Injectable()
export class EvidenceService {
  private maxBytes = Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024;

  constructor(
    private prisma: PrismaService,
    private crypto: CryptoService,
    private storage: StorageService,
  ) {}

  async add(reportId: string, input: Buffer, source: 'UPLOAD' | 'SEMA_SHARE', label?: string) {
    if (!input || input.length === 0) throw new BadRequestException('The file is empty.');
    if (input.length > this.maxBytes) throw new PayloadTooLargeException('The file is too large.');
    const mime = sniffType(input);
    if (!mime) throw new UnprocessableEntityException('This file type is not supported.');
    if (input.toString('latin1').includes(EICAR)) {
      throw new UnprocessableEntityException('This file could not be accepted.');
    }

    let out = input;
    let stripped = false;
    if (mime === 'image/jpeg' || mime === 'image/png') {
      try {
        const mod: any = await import('sharp');
        const sharp = mod.default ?? mod;
        // sharp drops EXIF/GPS/author metadata unless withMetadata() is called
        out = await sharp(input).rotate().toBuffer();
        stripped = true;
      } catch {
        out = input; // flagged below; do not log file content
      }
    }

    const objectKey = await this.storage.save(this.crypto.encryptBuffer(out));
    return this.prisma.evidence.create({
      data: {
        reportId,
        objectKey,
        sizeBytes: out.length,
        mimeType: mime,
        serverChecksum: this.crypto.sha256(out),
        metadataStripped: stripped,
        scanResult: 'CLEAN_BASIC',
        source,
        label: label ? label.slice(0, 80) : null,
      },
    });
  }

  async remove(evidenceId: string) {
    const ev = await this.prisma.evidence.findUnique({ where: { id: evidenceId } });
    if (!ev) return;
    await this.storage.remove(ev.objectKey);
    await this.prisma.evidence.delete({ where: { id: evidenceId } });
  }

  async purgeForReport(reportId: string) {
    const items = await this.prisma.evidence.findMany({ where: { reportId } });
    for (const ev of items) await this.storage.remove(ev.objectKey);
    await this.prisma.evidence.deleteMany({ where: { reportId } });
  }
}
