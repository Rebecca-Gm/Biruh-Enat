import { BadRequestException, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash } from 'crypto';
import { AuditService } from '../common/audit.service';
import { CryptoService } from '../common/crypto.service';
import { newReference, newSecret, normalizeCode } from '../common/ids';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAnonymousReportDto } from './dto';

@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private crypto: CryptoService,
    private audit: AuditService,
    private jwt: JwtService,
  ) {}

  async createAnonymous(dto: CreateAnonymousReportDto, idempotencyKey: string) {
    if (!idempotencyKey || idempotencyKey.length < 16 || idempotencyKey.length > 100) {
      throw new BadRequestException('A valid Idempotency-Key header is required.');
    }
    if (dto.consentC1 !== true) {
      throw new BadRequestException('We need your permission to store and review this report.');
    }
    if (dto.acknowledgedAnonymityLimits !== true) {
      throw new BadRequestException('Please confirm you have read the notice about the limits of anonymity.');
    }
    const description = dto.description?.trim() || '';
    const categories = dto.categories ?? [];
    if (categories.length === 0 && !description) {
      throw new BadRequestException(
        "Please choose a category (you can pick \"I'm not sure\") or tell us briefly what happened.",
      );
    }

    const idempotencyHash = createHash('sha256').update(idempotencyKey).digest('hex');
    const existing = await this.prisma.report.findUnique({ where: { idempotencyHash } });
    if (existing) return this.alreadySubmitted(existing.reference);

    for (let attempt = 0; attempt < 5; attempt++) {
      const reference = newReference();
      const secret = newSecret();
      const secretHash = await bcrypt.hash(normalizeCode(secret), 10);
      try {
        const report = await this.prisma.report.create({
          data: {
            reference,
            secretHash,
            idempotencyHash,
            mode: 'ANONYMOUS',
            relationship: dto.relationship,
            categories,
            onlineSubtypes: dto.onlineSubtypes ?? [],
            stillHappening: dto.stillHappening,
            flagUserUrgent: dto.stillHappening === 'YES', // reporter-typed, shown "as reported"
            dateMode: dto.dateMode,
            dateValue: dto.dateValue,
            region: dto.region,
            onlinePlatform: dto.onlinePlatform,
            descriptionEnc: this.crypto.encryptText(description),
            helpWanted: dto.helpWanted ?? [],
            consentC2: dto.consentC2 === true,
            incomplete: !(description && categories.length > 0),
          },
        });
        await this.audit.log({ action: 'REPORT_RECEIVED', recordId: report.id }); // no identifiers
        const trackingToken = await this.jwt.signAsync({ typ: 'tracker', sub: report.id }, { expiresIn: '15m' });
        return {
          reference,
          secret, // shown ONCE; only a salted hash is stored
          trackingToken, // lets the client upload evidence right after submitting
          message:
            'Save your reference and secret now. We cannot show the secret again and we cannot reset it.',
        };
      } catch (e: any) {
        if (e?.code === 'P2002') {
          const target = JSON.stringify(e.meta?.target ?? '');
          if (target.includes('idempotencyHash')) {
            const again = await this.prisma.report.findUnique({ where: { idempotencyHash } });
            if (again) return this.alreadySubmitted(again.reference);
          }
          continue; // reference collision: try a new one
        }
        throw e;
      }
    }
    throw new BadRequestException('Could not create the report. Please try again.');
  }

  private alreadySubmitted(reference: string) {
    return {
      reference,
      alreadySubmitted: true,
      message:
        'This report was already received. The secret cannot be shown again. If you did not get it, submit again; duplicates are okay and will be linked.',
    };
  }
}
