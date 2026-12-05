import { Global, Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { RolesGuard } from './roles.guard';
import { StaffGuard } from './staff.guard';
import { TrackerGuard } from './tracker.guard';

@Global()
@Module({
  controllers: [AuthController],
  providers: [StaffGuard, RolesGuard, TrackerGuard],
  exports: [StaffGuard, RolesGuard, TrackerGuard],
})
export class AuthModule {}
