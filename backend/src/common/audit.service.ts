import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditInput {
  actorId?: string;
  actorRole?: string;
  action: string;
  recordId?: string;
  reasonCode?: string;
  detail?: string; // codes only, never content
}

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(e: AuditInput) {
    await this.prisma.auditEvent.create({ data: e });
  }
}
