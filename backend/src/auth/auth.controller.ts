import { Body, Controller, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { AuditService } from '../common/audit.service';
import { PrismaService } from '../prisma/prisma.service';

class LoginDto {
  @IsString() @MaxLength(100) username: string;
  @IsString() @MaxLength(200) password: string;
  @IsOptional() @IsString() @MaxLength(10) otp?: string;
}

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10); // equalises timing for unknown users

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private prisma: PrismaService, private jwt: JwtService, private audit: AuditService) {}

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body() dto: LoginDto) {
    const staff = await this.prisma.staff.findUnique({ where: { username: dto.username.toLowerCase() } });
    const ok = await bcrypt.compare(dto.password, staff?.passwordHash ?? DUMMY_HASH);
    // MFA is a stub for the demo: when MFA_ENABLED=true a fixed demo code is required.
    const mfaOk = process.env.MFA_ENABLED === 'true' ? dto.otp === process.env.MFA_DEMO_CODE : true;

    if (!staff || !staff.active || !ok || !mfaOk) {
      await this.audit.log({ action: 'STAFF_LOGIN_FAILED' }); // no username stored
      throw new UnauthorizedException('Invalid credentials.');
    }
    await this.audit.log({ actorId: staff.id, actorRole: staff.role, action: 'STAFF_LOGIN' });
    const accessToken = await this.jwt.signAsync({ typ: 'staff', sub: staff.id }, { expiresIn: '15m' });
    return { accessToken, expiresInMinutes: 15, role: staff.role, organizationId: staff.organizationId };
  }
}
