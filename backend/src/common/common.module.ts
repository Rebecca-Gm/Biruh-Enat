import { Global, Module } from '@nestjs/common';
import { AttemptLimiter } from './attempt-limiter.service';
import { AuditService } from './audit.service';
import { CryptoService } from './crypto.service';
import { EvidenceService } from './evidence.service';
import { StorageService } from './storage.service';

@Global()
@Module({
  providers: [CryptoService, AuditService, AttemptLimiter, StorageService, EvidenceService],
  exports: [CryptoService, AuditService, AttemptLimiter, StorageService, EvidenceService],
})
export class CommonModule {}
