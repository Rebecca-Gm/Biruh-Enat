import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role, Staff } from '@prisma/client';
import { Response } from 'express';
import { CurrentStaff } from '../auth/current.decorators';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { StaffGuard } from '../auth/staff.guard';
import { CasesService } from './cases.service';
import { AssignDto, EvidenceOpenDto, FollowUpDto, PriorityDto, StaffMessageDto, StatusDto } from './dto';

@ApiTags('cases (staff)')
@ApiBearerAuth()
@UseGuards(StaffGuard, RolesGuard)
@Controller('cases')
export class CasesController {
  constructor(private cases: CasesService) {}

  @Get()
  @Roles(Role.SCREENER, Role.CASE_WORKER, Role.ORG_ADMIN)
  list(@CurrentStaff() staff: Staff) {
    return this.cases.list(staff);
  }

  @Get('assignable-staff')
  @Roles(Role.SCREENER, Role.ORG_ADMIN)
  assignable(@CurrentStaff() staff: Staff) {
    return this.cases.assignable(staff);
  }

  @Get(':id')
  @Roles(Role.SCREENER, Role.CASE_WORKER)
  detail(@CurrentStaff() staff: Staff, @Param('id', ParseUUIDPipe) id: string) {
    return this.cases.detail(staff, id);
  }

  @Post(':id/screen')
  @HttpCode(200)
  @Roles(Role.SCREENER)
  screen(@CurrentStaff() staff: Staff, @Param('id', ParseUUIDPipe) id: string) {
    return this.cases.screen(staff, id);
  }

  @Post(':id/assign')
  @HttpCode(200)
  @Roles(Role.SCREENER, Role.ORG_ADMIN)
  assign(@CurrentStaff() staff: Staff, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AssignDto) {
    return this.cases.assign(staff, id, dto);
  }

  @Post(':id/priority')
  @HttpCode(200)
  @Roles(Role.SCREENER, Role.CASE_WORKER)
  priority(@CurrentStaff() staff: Staff, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PriorityDto) {
    return this.cases.setPriority(staff, id, dto);
  }

  @Post(':id/status')
  @HttpCode(200)
  @Roles(Role.SCREENER, Role.CASE_WORKER, Role.ORG_ADMIN)
  status(@CurrentStaff() staff: Staff, @Param('id', ParseUUIDPipe) id: string, @Body() dto: StatusDto) {
    return this.cases.changeStatus(staff, id, dto);
  }

  @Post(':id/followups')
  @Roles(Role.CASE_WORKER)
  followUp(@CurrentStaff() staff: Staff, @Param('id', ParseUUIDPipe) id: string, @Body() dto: FollowUpDto) {
    return this.cases.addFollowUp(staff, id, dto);
  }

  @Post(':id/messages')
  @Roles(Role.SCREENER, Role.CASE_WORKER)
  message(@CurrentStaff() staff: Staff, @Param('id', ParseUUIDPipe) id: string, @Body() dto: StaffMessageDto) {
    return this.cases.sendMessage(staff, id, dto.body);
  }

  @Post(':id/conflict')
  @HttpCode(200)
  @Roles(Role.SCREENER, Role.CASE_WORKER)
  conflict(@CurrentStaff() staff: Staff, @Param('id', ParseUUIDPipe) id: string) {
    return this.cases.declareConflict(staff, id);
  }

  @Post(':id/evidence/:evidenceId/open')
  @HttpCode(200)
  @Roles(Role.CASE_WORKER)
  async openEvidence(
    @CurrentStaff() staff: Staff,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('evidenceId', ParseUUIDPipe) evidenceId: string,
    @Body() dto: EvidenceOpenDto,
    @Res() res: Response,
  ) {
    const { buf, mimeType } = await this.cases.readEvidence(staff, id, evidenceId, dto.reasonCode);
    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': 'inline',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'",
    });
    res.send(buf);
  }

  @Get(':id/sema-shares')
  @Roles(Role.CASE_WORKER)
  semaShares(@CurrentStaff() staff: Staff, @Param('id', ParseUUIDPipe) id: string) {
    return this.cases.semaShares(staff, id);
  }
}
