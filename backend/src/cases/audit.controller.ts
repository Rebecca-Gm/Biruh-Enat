import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { StaffGuard } from '../auth/staff.guard';
import { CurrentStaff } from '../auth/current.decorators';
import { AuditService } from '../common/audit.service';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('audit')
@ApiBearerAuth()
@UseGuards(StaffGuard, RolesGuard)
@Controller('audit')
export class AuditController {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  /** Audit admins see logs only. Logs hold codes and IDs, never case content. Read-only: no update/delete routes exist. */
  @Get()
  @Roles(Role.AUDIT_ADMIN)
  async list(@CurrentStaff() staff: any, @Query('limit') limit?: string) {
    const take = Math.min(Math.max(Number(limit) || 100, 1), 500);
    await this.audit.log({ actorId: staff.id, actorRole: staff.role, action: 'AUDIT_VIEWED' });
    return this.prisma.auditEvent.findMany({ orderBy: { createdAt: 'desc' }, take });
  }
}
