import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { CaseStatus, Report } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { AttemptLimiter } from '../common/attempt-limiter.service';
import { AuditService } from '../common/audit.service';
import { CryptoService } from '../common/crypto.service';
import { EvidenceService } from '../common/evidence.service';
import { normalizeCode, normalizeReference } from '../common/ids';
import { DEFAULT_CLOSURE_MESSAGES, reporterLabel } from '../common/status-rules';
import { PrismaService } from '../prisma/prisma.service';
import { SemaShareDto } from './dto';

const DUMMY_HASH = bcrypt.hashSync('not-a-real-secret', 10); // same cost as real hashes
const NOT_FOUND_MSG = 'We could not find a report with those details.';

@Injectable()
export class TrackingService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private limiter: AttemptLimiter,
    private audit: AuditService,
    private crypto: CryptoService,
    private evidence: EvidenceService,
  ) {}

  /** FR-TRK-001/002: wrong reference and wrong secret are indistinguishable. */
  async login(ip: string, reference: string, secret: string) {
    const ref = normalizeReference(reference);
    const keys = [`ip:${ip}`, `ipref:${ip}|${ref}`];

    const wait = this.limiter.check(keys);
    if (wait > 0) {
      throw new HttpException('Too many attempts. Please wait a little and try again.', 429);
    }

    const report = await this.prisma.report.findFirst({ where: { reference: ref, deletedAt: null } });
    const ok = await bcrypt.compare(normalizeCode(secret), report?.secretHash ?? DUMMY_HASH);
    if (!report || !ok) {
      this.limiter.recordFailure(keys);
      throw new UnauthorizedException(NOT_FOUND_MSG);
    }
    this.limiter.recordSuccess(keys);
    await this.audit.log({ action: 'REPORT_TRACKED', recordId: report.id });
    const token = await this.jwt.signAsync({ typ: 'tracker', sub: report.id }, { expiresIn: '15m' });
    return { token, expiresInMinutes: 15 };
  }

  /** What the reporter may see (Section 11.1). Never priority, flags, notes or staff names. */
  async me(report: Report) {
    const msgs = await this.prisma.message.findMany({ where: { reportId: report.id }, orderBy: { createdAt: 'asc' } });
    await this.prisma.message.updateMany({
      where: { reportId: report.id, direction: 'STAFF', readAt: null },
      data: { readAt: new Date() },
    });
    const evidenceCount = await this.prisma.evidence.count({ where: { reportId: report.id } });
    const closed = report.status === CaseStatus.CLOSED;
    return {
      reference: report.reference,
      submittedDate: report.createdAt.toISOString().slice(0, 10),
      status: reporterLabel(report.status),
      closed,
      closureMessage: closed
        ? report.closureMessage ?? DEFAULT_CLOSURE_MESSAGES[report.closureReason ?? 'OTHER']
        : null,
      submitted: {
        relationship: report.relationship,
        categories: report.categories,
        onlineSubtypes: report.onlineSubtypes,
        stillHappening: report.stillHappening,
        dateMode: report.dateMode,
        dateValue: report.dateValue,
        region: report.region,
        onlinePlatform: report.onlinePlatform,
        description: this.crypto.decryptText(report.descriptionEnc),
        helpWanted: report.helpWanted,
        evidenceCount,
      },
      messages: msgs.map((m) => ({
        from: m.direction === 'STAFF' ? 'Case worker' : 'You', // role label only
        body: this.crypto.decryptText(m.bodyEnc),
        date: m.createdAt.toISOString().slice(0, 10),
      })),
      suggestedServices: [], // staff-suggested services are a P2 item
    };
  }

  async reply(report: Report, body: string) {
    if (report.status === CaseStatus.CLOSED) throw new ConflictException('This report is closed.');
    await this.prisma.message.create({
      data: { reportId: report.id, direction: 'REPORTER', bodyEnc: this.crypto.encryptText(body) },
    });
    await this.audit.log({ action: 'REPORTER_REPLIED', recordId: report.id });
    return { ok: true };
  }

  async addEvidence(report: Report, file: Express.Multer.File | undefined, label?: string) {
    if (!file) throw new BadRequestException('No file was received.');
    if (report.status === CaseStatus.CLOSED) throw new ConflictException('This report is closed.');
    const ev = await this.evidence.add(report.id, file.buffer, 'UPLOAD', label);
    await this.audit.log({ action: 'EVIDENCE_ADDED', recordId: report.id });
    return { evidenceId: ev.id, metadataStripped: ev.metadataStripped, sizeBytes: ev.sizeBytes };
  }

  /** UC-SEMA-016 server side. Requires explicit confirmation flags; stores exactly what was sent. */
  async semaShare(report: Report, dto: SemaShareDto) {
    if (dto.consentC7 !== true || dto.confirmedAfterPreview !== true) {
      throw new BadRequestException('Sharing needs your explicit confirmation after you preview it.');
    }
    if (report.status === CaseStatus.CLOSED) {
      throw new ConflictException('This report is closed and cannot take new attachments.');
    }
    const createdEvidence: string[] = [];
    try {
      const stored: any[] = [];
      for (const item of dto.items) {
        const files: any[] = [];
        for (const f of item.files ?? []) {
          let evidenceId: string | null = null;
          if (f.contentBase64) {
            const ev = await this.evidence.add(report.id, Buffer.from(f.contentBase64, 'base64'), 'SEMA_SHARE', f.label);
            createdEvidence.push(ev.id);
            evidenceId = ev.id;
          }
          files.push({ label: f.label, mimeType: f.mimeType, sha256: f.sha256, sizeBytes: f.sizeBytes, evidenceId });
        }
        stored.push({
          description: item.description,
          dateText: item.dateText,
          onlinePlatform: item.onlinePlatform,
          files,
        });
      }
      const receiptId = randomUUID();
      await this.prisma.semaShare.create({
        data: {
          reportId: report.id,
          receiptId,
          itemCount: stored.length,
          payloadEnc: this.crypto.encryptText(JSON.stringify({ metadataChoice: dto.metadataChoice, items: stored })),
        },
      });
      await this.audit.log({ action: 'SEMA_SHARE_RECEIVED', recordId: report.id, detail: `items:${stored.length}` });
      return { receiptId, itemCount: stored.length };
    } catch (e) {
      for (const id of createdEvidence) await this.evidence.remove(id); // no partial attachment (E5)
      throw e;
    }
  }

  /** UC-TRK-007. WITHDRAW stops processing; DELETE also erases content (legal hold rules: see [L]). */
  async withdraw(report: Report, mode: 'WITHDRAW' | 'DELETE') {
    if (mode === 'DELETE') {
      await this.evidence.purgeForReport(report.id);
      await this.prisma.message.deleteMany({ where: { reportId: report.id } });
      await this.prisma.semaShare.deleteMany({ where: { reportId: report.id } });
      await this.prisma.report.update({
        where: { id: report.id },
        data: {
          status: CaseStatus.CLOSED,
          closureReason: 'WITHDRAWN',
          descriptionEnc: null,
          region: null,
          onlinePlatform: null,
          dateValue: null,
          deletedAt: new Date(),
        },
      });
      await this.audit.log({ action: 'REPORT_DELETED', recordId: report.id });
    } else {
      await this.prisma.report.update({
        where: { id: report.id },
        data: { status: CaseStatus.CLOSED, closureReason: 'WITHDRAWN' },
      });
      await this.audit.log({ action: 'REPORT_WITHDRAWN', recordId: report.id });
    }
    return {
      confirmedOn: new Date().toISOString().slice(0, 10),
      mode,
      message:
        mode === 'DELETE'
          ? 'Your report content has been erased. A record that this happened may be kept without any of your content. Copies held by others (if you agreed to any referral) may not be erasable.'
          : 'Your report has been withdrawn and staff will stop working on it.',
    };
  }
}
