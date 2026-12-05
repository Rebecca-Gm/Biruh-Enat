import { Body, Controller, Get, HttpCode, Post, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Report } from '@prisma/client';
import { CurrentReport } from '../auth/current.decorators';
import { TrackerGuard } from '../auth/tracker.guard';
import { ReplyDto, SemaShareDto, TrackLoginDto, WithdrawDto } from './dto';
import { TrackingService } from './tracking.service';

@ApiTags('tracking')
@Controller('tracking')
export class TrackingController {
  constructor(private tracking: TrackingService) {}

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  login(@Body() dto: TrackLoginDto, @Req() req: any) {
    // The IP is used in memory for throttling only. It is never stored or logged.
    return this.tracking.login(req.ip ?? 'unknown', dto.reference, dto.secret);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(TrackerGuard)
  me(@CurrentReport() report: Report) {
    return this.tracking.me(report);
  }

  @Post('messages')
  @ApiBearerAuth()
  @UseGuards(TrackerGuard)
  reply(@CurrentReport() report: Report, @Body() dto: ReplyDto) {
    return this.tracking.reply(report, dto.body);
  }

  @Post('evidence')
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseGuards(TrackerGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024, files: 1 } }),
  )
  addEvidence(
    @CurrentReport() report: Report,
    @UploadedFile() file: Express.Multer.File,
    @Body('label') label?: string,
  ) {
    return this.tracking.addEvidence(report, file, label);
  }

  @Post('sema-share')
  @ApiBearerAuth()
  @UseGuards(TrackerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  semaShare(@CurrentReport() report: Report, @Body() dto: SemaShareDto) {
    return this.tracking.semaShare(report, dto);
  }

  @Post('withdraw')
  @ApiBearerAuth()
  @HttpCode(200)
  @UseGuards(TrackerGuard)
  withdraw(@CurrentReport() report: Report, @Body() dto: WithdrawDto) {
    return this.tracking.withdraw(report, dto.mode);
  }
}
