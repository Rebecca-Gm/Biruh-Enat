import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CaseStatus, Priority, Report, Role, Staff } from '@prisma/client';
import { AuditService } from '../common/audit.service';
import { CryptoService } from '../common/crypto.service';
import { StorageService } from '../common/storage.service';
import {
  DEFAULT_CLOSURE_MESSAGES,
  EARLY_CLOSE_REASONS,
  findTransition,
} from '../common/status-rules';
import { PrismaService } from '../prisma/prisma.service';
import { AssignDto, FollowUpDto, PriorityDto, StatusDto } from './dto';

type Level = 'minimal' | 'screen' | 'work';

const PRIORITY_RANK: Record<string, number> = { URGENT: 3, ELEVATED: 2, STANDARD: 1 };
const IDENTIFYING_PATTERN = /\b(your name|full name|phone|telephone|mobile|email|e-mail|address|where do you live|national id)\b/i;

@Injectable()
export class CasesService {
  constructor(
    private prisma: PrismaService,
    private crypto: CryptoService,
    private audit: AuditService,
    private storage: StorageService,
  ) {}

  // ---------- access control (server-side, deny by default) ----------
  private async load(staff: Staff, id: string, level: Level): Promise<Report> {
    const report = await this.prisma.report.findFirst({
      where: { id, deletedAt: null, organizationId: staff.organizationId },
    });
    if (!report) throw new NotFoundException();

    const blocked = await this.prisma.conflictBlock.findUnique({
      where: { reportId_staffId: { reportId: id, staffId: staff.id } },
    });
    const isAssignedWorker = staff.role === Role.CASE_WORKER && report.assignedToId === staff.id;
    let allowed = false;
    if (!blocked) {
      if (level === 'minimal') allowed = staff.role === Role.SCREENER || staff.role === Role.ORG_ADMIN || isAssignedWorker;
      if (level === 'screen') allowed = staff.role === Role.SCREENER || isAssignedWorker;
      if (level === 'work') allowed = isAssignedWorker;
    }
    if (!allowed) {
      await this.audit.log({
        actorId: staff.id,
        actorRole: staff.role,
        action: 'ACCESS_DENIED',
        recordId: id,
        detail: blocked ? 'CONFLICT_BLOCK' : 'NOT_ASSIGNED',
      });
      throw new ForbiddenException();
    }
    return report;
  }

  // ---------- queue ----------
  async list(staff: Staff) {
    const where: any = { deletedAt: null, organizationId: staff.organizationId };
    if (staff.role === Role.CASE_WORKER) where.assignedToId = staff.id;

    const [rows, blocks] = await Promise.all([
      this.prisma.report.findMany({
        where,
        select: {
          id: true,
          reference: true,
          createdAt: true,
          status: true,
          priority: true,
          flagUserUrgent: true,
          incomplete: true,
          categories: true,
          relationship: true,
          mode: true,
          awaitingReporter: true,
          _count: { select: { evidence: true } },
        },
      }),
      this.prisma.conflictBlock.findMany({ where: { staffId: staff.id }, select: { reportId: true } }),
    ]);
    const blocked = new Set(blocks.map((b) => b.reportId));

    // Sorted by STAFF-SET priority, then reporter-typed flag, then oldest first. No computed risk.
    const sorted = rows
      .filter((r) => !blocked.has(r.id))
      .sort(
        (a, b) =>
          (PRIORITY_RANK[b.priority ?? ''] ?? 0) - (PRIORITY_RANK[a.priority ?? ''] ?? 0) ||
          Number(b.flagUserUrgent) - Number(a.flagUserUrgent) ||
          a.createdAt.getTime() - b.createdAt.getTime(),
      );

    await this.audit.log({ actorId: staff.id, actorRole: staff.role, action: 'QUEUE_VIEWED' });
    return sorted.map((r) => ({
      id: r.id,
      reference: r.reference,
      receivedDate: r.createdAt.toISOString().slice(0, 10), // day granularity only
      status: r.status,
      priority: r.priority,
      reporterFlags: { userReportedUrgent: r.flagUserUrgent },
      incomplete: r.incomplete,
      categories: r.categories,
      relationship: r.relationship,
      reporterMode: 'Anonymous',
      hasEvidence: r._count.evidence > 0,
      awaitingReporter: r.awaitingReporter,
    }));
  }

  async assignable(staff: Staff) {
    const rows = await this.prisma.staff.findMany({
      where: { role: Role.CASE_WORKER, active: true, organizationId: staff.organizationId },
      select: { id: true, username: true },
    });
    return rows;
  }

  // ---------- detail ----------
  async detail(staff: Staff, id: string) {
    const r = await this.load(staff, id, 'screen');
    const isWorker = staff.role === Role.CASE_WORKER;
    const [evidence, messages, followUps] = await Promise.all([
      this.prisma.evidence.findMany({ where: { reportId: id }, orderBy: { createdAt: 'asc' } }),
      this.prisma.message.findMany({ where: { reportId: id }, orderBy: { createdAt: 'asc' } }),
      isWorker ? this.prisma.followUp.findMany({ where: { reportId: id }, orderBy: { createdAt: 'asc' } }) : [],
    ]);
    await this.audit.log({ actorId: staff.id, actorRole: staff.role, action: 'CASE_VIEWED', recordId: id });
    return {
      id: r.id,
      reference: r.reference,
      receivedDate: r.createdAt.toISOString().slice(0, 10),
      reporterMode: 'Anonymous',
      status: r.status,
      awaitingReporter: r.awaitingReporter,
      priority: r.priority,
      priorityReasonCode: r.priorityReasonCode,
      reporterFlags: { userReportedUrgent: r.flagUserUrgent },
      incomplete: r.incomplete,
      incident: {
        relationship: r.relationship,
        categories: r.categories,
        onlineSubtypes: r.onlineSubtypes,
        stillHappening: r.stillHappening,
        dateMode: r.dateMode,
        dateValue: r.dateValue,
        region: r.region,
        onlinePlatform: r.onlinePlatform,
        description: this.crypto.decryptText(r.descriptionEnc),
        helpWanted: r.helpWanted,
      },
      // Screeners see an indicator only; assigned workers see a list (no file names exist to show).
      evidence: isWorker
        ? evidence.map((e) => ({ id: e.id, mimeType: e.mimeType, sizeBytes: e.sizeBytes, source: e.source, addedOn: e.createdAt.toISOString().slice(0, 10) }))
        : { count: evidence.length },
      messages: messages.map((m) => ({
        from: m.direction === 'STAFF' ? 'Staff' : 'Reporter',
        body: this.crypto.decryptText(m.bodyEnc),
        date: m.createdAt.toISOString().slice(0, 10),
      })),
      followUps: isWorker ? followUps : undefined,
    };
  }

  // ---------- workflow ----------
  async assign(staff: Staff, id: string, dto: AssignDto) {
    const r = await this.load(staff, id, 'minimal');
    if (r.status !== CaseStatus.INITIAL_SCREENING) {
      throw new BadRequestException('A case can only be assigned after initial screening starts.');
    }
    const target = await this.prisma.staff.findFirst({
      where: { id: dto.staffId, role: Role.CASE_WORKER, active: true, organizationId: staff.organizationId },
    });
    const blocked = target
      ? await this.prisma.conflictBlock.findUnique({ where: { reportId_staffId: { reportId: id, staffId: target.id } } })
      : null;
    if (!target || blocked) throw new BadRequestException('That staff member cannot be assigned to this case.');

    await this.prisma.report.update({ where: { id }, data: { assignedToId: target.id, status: CaseStatus.ASSIGNED } });
    await this.audit.log({
      actorId: staff.id,
      actorRole: staff.role,
      action: 'CASE_ASSIGNED',
      recordId: id,
      detail: `to:${target.id}`,
    });
    return { ok: true, status: CaseStatus.ASSIGNED };
  }

  async setPriority(staff: Staff, id: string, dto: PriorityDto) {
    await this.load(staff, id, 'screen');
    await this.prisma.report.update({
      where: { id },
      data: {
        priority: dto.priority,
        priorityReasonCode: dto.reasonCode,
        priorityById: staff.id,
        prioritySetAt: new Date(),
      },
    });
    await this.audit.log({
      actorId: staff.id,
      actorRole: staff.role,
      action: 'PRIORITY_SET',
      recordId: id,
      reasonCode: dto.reasonCode,
      detail: dto.priority,
    });
    return { ok: true, priority: dto.priority };
  }

  async changeStatus(staff: Staff, id: string, dto: StatusDto) {
    const level: Level = staff.role === Role.ORG_ADMIN ? 'minimal' : staff.role === Role.SCREENER ? 'screen' : 'work';
    const r = await this.load(staff, id, level);

    if (dto.to === CaseStatus.ASSIGNED) {
      throw new BadRequestException('Use the assign action to assign a case.');
    }
    const rule = findTransition(r.status, dto.to);
    if (!rule) throw new BadRequestException('This status change is not allowed.');
    if (!rule.roles.includes(staff.role)) throw new ForbiddenException();

    const data: any = { status: dto.to };

    if (r.status === CaseStatus.ASSIGNED && dto.to === CaseStatus.SUPPORT_IN_PROGRESS) {
      const actions =
        (await this.prisma.followUp.count({ where: { reportId: id } })) +
        (await this.prisma.message.count({ where: { reportId: id, direction: 'STAFF' } }));
      if (actions === 0) {
        throw new BadRequestException('Record a first action (follow-up or message) before starting support.');
      }
    }

    if (dto.to === CaseStatus.CLOSED) {
      if (!dto.closureReason) throw new BadRequestException('A closure reason is required.');
      if (r.status === CaseStatus.INITIAL_SCREENING && !EARLY_CLOSE_REASONS.includes(dto.closureReason)) {
        throw new BadRequestException('At screening a case can only be closed as out of scope, duplicate or withdrawn.');
      }
      data.closureReason = dto.closureReason;
      data.closureMessage = dto.closureMessage ?? DEFAULT_CLOSURE_MESSAGES[dto.closureReason];
    }

    if (r.status === CaseStatus.CLOSED) {
      // reopen
      if (!dto.reopenReason) throw new BadRequestException('A reason is required to reopen a case.');
      if (staff.role === Role.CASE_WORKER && !dto.supervisorApprovedBy) {
        throw new BadRequestException('Supervisor approval is required to reopen a case.');
      }
      data.closureReason = null;
      data.closureMessage = null;
    }

    await this.prisma.report.update({ where: { id }, data });
    await this.audit.log({
      actorId: staff.id,
      actorRole: staff.role,
      action: 'STATUS_CHANGED',
      recordId: id,
      reasonCode: dto.closureReason ?? (r.status === CaseStatus.CLOSED ? 'REOPEN' : undefined),
      detail: `${r.status}->${dto.to}`,
    });
    return { ok: true, status: dto.to };
  }

  async screen(staff: Staff, id: string) {
    return this.changeStatus(staff, id, { to: CaseStatus.INITIAL_SCREENING } as StatusDto);
  }

  async addFollowUp(staff: Staff, id: string, dto: FollowUpDto) {
    await this.load(staff, id, 'work');
    const f = await this.prisma.followUp.create({
      data: { reportId: id, staffId: staff.id, actionType: dto.actionType, outcome: dto.outcome, nextStep: dto.nextStep },
    });
    await this.audit.log({ actorId: staff.id, actorRole: staff.role, action: 'FOLLOWUP_RECORDED', recordId: id, detail: dto.actionType });
    return { id: f.id };
  }

  async sendMessage(staff: Staff, id: string, body: string) {
    await this.load(staff, id, 'screen');
    await this.prisma.message.create({
      data: { reportId: id, direction: 'STAFF', bodyEnc: this.crypto.encryptText(body) },
    });
    await this.audit.log({ actorId: staff.id, actorRole: staff.role, action: 'MESSAGE_SENT', recordId: id });
    // Pattern WARNING only (BR-ANON-07): staff decide. Anonymous reporters must never be required to identify themselves.
    const warnings = IDENTIFYING_PATTERN.test(body)
      ? ['This message may ask for identifying details. Anonymous reporters must not be required to give them.']
      : [];
    return { ok: true, warnings };
  }

  async declareConflict(staff: Staff, id: string) {
    const r = await this.prisma.report.findFirst({ where: { id, deletedAt: null, organizationId: staff.organizationId } });
    if (!r) throw new NotFoundException();
    await this.prisma.conflictBlock.upsert({
      where: { reportId_staffId: { reportId: id, staffId: staff.id } },
      create: { reportId: id, staffId: staff.id },
      update: {},
    });
    if (r.assignedToId === staff.id) {
      // reassign is the one allowed step "backwards"
      await this.prisma.report.update({ where: { id }, data: { assignedToId: null, status: CaseStatus.INITIAL_SCREENING } });
    }
    await this.audit.log({ actorId: staff.id, actorRole: staff.role, action: 'CONFLICT_DECLARED', recordId: id });
    return { ok: true };
  }

  // ---------- evidence (separate permission + reason + audit) ----------
  async readEvidence(staff: Staff, id: string, evidenceId: string, reasonCode: string) {
    if (!staff.canViewEvidence) {
      await this.audit.log({ actorId: staff.id, actorRole: staff.role, action: 'ACCESS_DENIED', recordId: id, detail: 'EVIDENCE_PERMISSION' });
      throw new ForbiddenException();
    }
    await this.load(staff, id, 'work');
    const ev = await this.prisma.evidence.findFirst({ where: { id: evidenceId, reportId: id } });
    if (!ev) throw new NotFoundException();
    const buf = this.crypto.decryptBuffer(await this.storage.read(ev.objectKey));
    await this.audit.log({
      actorId: staff.id,
      actorRole: staff.role,
      action: 'EVIDENCE_OPENED',
      recordId: id,
      reasonCode,
      detail: `evidence:${ev.id}`,
    });
    return { buf, mimeType: ev.mimeType };
  }

  async semaShares(staff: Staff, id: string) {
    if (!staff.canViewEvidence) throw new ForbiddenException();
    await this.load(staff, id, 'work');
    const rows = await this.prisma.semaShare.findMany({ where: { reportId: id }, orderBy: { createdAt: 'asc' } });
    await this.audit.log({ actorId: staff.id, actorRole: staff.role, action: 'SEMA_SHARE_VIEWED', recordId: id });
    return rows.map((s) => ({
      receiptId: s.receiptId,
      sharedOn: s.createdAt.toISOString().slice(0, 10),
      package: JSON.parse(this.crypto.decryptText(s.payloadEnc) ?? '{}'),
    }));
  }
}
