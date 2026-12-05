import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AuditService } from '../common/audit.service';
import { ROLES_KEY } from './roles.decorator';

/** Deny by default: an endpoint without @Roles() is refused (GSEC-3). */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector, private audit: AuditService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()]);
    const staff = ctx.switchToHttp().getRequest().staff;
    if (roles && staff && roles.includes(staff.role)) return true;
    if (staff) {
      await this.audit.log({ actorId: staff.id, actorRole: staff.role, action: 'ACCESS_DENIED', detail: 'ROLE' });
    }
    throw new ForbiddenException();
  }
}
