import { Module } from '@nestjs/common';
import { AuditController } from './audit.controller';
import { CasesController } from './cases.controller';
import { CasesService } from './cases.service';

@Module({ controllers: [CasesController, AuditController], providers: [CasesService] })
export class CasesModule {}
