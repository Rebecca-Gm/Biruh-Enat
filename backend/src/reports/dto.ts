import { IsArray, IsBoolean, IsIn, IsOptional, IsString, MaxLength, ArrayMaxSize } from 'class-validator';

export const CATEGORIES = [
  'PHYSICAL',
  'SEXUAL',
  'EMOTIONAL',
  'ECONOMIC',
  'HARMFUL_PRACTICE',
  'ONLINE_TECH',
  'OTHER',
  'NOT_SURE',
];
export const ONLINE_SUBTYPES = [
  'HARASSMENT',
  'STALKING_MONITORING',
  'THREATS_BLACKMAIL',
  'IMPERSONATION',
  'IMAGE_ABUSE',
  'OTHER',
];
export const RELATIONSHIPS = ['HAPPENED_TO_ME', 'I_SAW_IT', 'SOMEONE_TOLD_ME', 'HELPING_SOMEONE', 'PREFER_NOT_TO_SAY'];
export const HELP_WANTED = [
  'ONLY_RECORDED',
  'INFORMATION',
  'MEDICAL',
  'COUNSELLING',
  'LEGAL',
  'SHELTER',
  'SOCIAL_ECONOMIC',
  'DIGITAL_SAFETY',
  'NO_REFERRAL',
];

/** Deliberately has NO name/phone/email/ID fields. forbidNonWhitelisted rejects any such extra field. */
export class CreateAnonymousReportDto {
  @IsBoolean() consentC1: boolean; // required: store and review this report
  @IsBoolean() acknowledgedAnonymityLimits: boolean; // ACK-1
  @IsOptional() @IsBoolean() consentC2?: boolean; // optional statistics, default off

  @IsOptional() @IsIn(RELATIONSHIPS) relationship?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(8) @IsIn(CATEGORIES, { each: true }) categories?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(6) @IsIn(ONLINE_SUBTYPES, { each: true }) onlineSubtypes?: string[];
  @IsOptional() @IsIn(['YES', 'NO', 'NOT_SURE', 'PREFER_NOT_TO_SAY']) stillHappening?: string;
  @IsOptional() @IsIn(['EXACT', 'APPROXIMATE', 'UNKNOWN', 'ONGOING']) dateMode?: string;
  @IsOptional() @IsString() @MaxLength(100) dateValue?: string;
  @IsOptional() @IsString() @MaxLength(100) region?: string;
  @IsOptional() @IsString() @MaxLength(100) onlinePlatform?: string;
  @IsOptional() @IsString() @MaxLength(10000) description?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(9) @IsIn(HELP_WANTED, { each: true }) helpWanted?: string[];
}
