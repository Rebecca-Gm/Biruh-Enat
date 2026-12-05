import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

/** Verifies the staff JWT, then re-loads the staff row on EVERY request so revocation is immediate (BR-PERM-03). */
@Injectable()
export class StaffGuard implements CanActivate {
  constructor(private jwt: JwtService, private prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const h: string = req.headers['authorization'] || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : '';
    try {
      const p: any = await this.jwt.verifyAsync(token);
      if (p.typ !== 'staff') throw new Error('wrong type');
      const staff = await this.prisma.staff.findUnique({ where: { id: p.sub } });
      if (!staff || !staff.active) throw new Error('inactive');
      req.staff = staff;
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
