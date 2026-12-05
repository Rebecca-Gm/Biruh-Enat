import { Body, Controller, Headers, Post } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CreateAnonymousReportDto } from './dto';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@Controller('reports')
export class ReportsController {
  constructor(private reports: ReportsService) {}

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiHeader({ name: 'Idempotency-Key', description: 'Random unique value per submission (16-100 chars)' })
  create(@Body() dto: CreateAnonymousReportDto, @Headers('idempotency-key') key: string) {
    return this.reports.createAnonymous(dto, key);
  }
}
