import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

/** Short-lived (15 min) reporter session token obtained with reference + secret. */
@Injectable()
export class TrackerGuard implements CanActivate {
  constructor(private jwt: JwtService, private prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const h: string = req.headers['authorization'] || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : '';
    try {
      const p: any = await this.jwt.verifyAsync(token);
      if (p.typ !== 'tracker') throw new Error('wrong type');
      const report = await this.prisma.report.findFirst({ where: { id: p.sub, deletedAt: null } });
      if (!report) throw new Error('gone');
      req.report = report;
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
