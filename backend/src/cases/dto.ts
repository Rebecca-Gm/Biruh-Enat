import { CaseStatus, Priority } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CLOSURE_REASONS, EVIDENCE_REASONS, PRIORITY_REASONS } from '../common/status-rules';

export class AssignDto {
  @IsUUID() staffId: string;
}

export class PriorityDto {
  @IsEnum(Priority) priority: Priority;
  @IsIn(PRIORITY_REASONS) reasonCode: string;
}

export class StatusDto {
  @IsEnum(CaseStatus) to: CaseStatus;
  @IsOptional() @IsIn(CLOSURE_REASONS) closureReason?: string;
  @IsOptional() @IsString() @MaxLength(500) closureMessage?: string;
  @IsOptional() @IsString() @MaxLength(200) reopenReason?: string;
  @IsOptional() @IsString() @MaxLength(100) supervisorApprovedBy?: string;
}

export class FollowUpDto {
  @IsIn(['MAILBOX_MESSAGE', 'CONTACT_ATTEMPT', 'REFERRAL_DISCUSSION', 'SAFETY_INFO_PROVIDED', 'OTHER'])
  actionType: string;
  @IsIn(['REACHED', 'NOT_REACHED', 'UNSAFE', 'COMPLETED', 'PENDING']) outcome: string;
  @IsOptional() @IsString() @MaxLength(200) nextStep?: string;
}

export class StaffMessageDto {
  @IsString() @MinLength(1) @MaxLength(5000) body: string;
}

export class EvidenceOpenDto {
  @IsIn(EVIDENCE_REASONS) reasonCode: string;
}
