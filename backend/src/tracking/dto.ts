import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class TrackLoginDto {
  @IsString() @MaxLength(50) reference: string;
  @IsString() @MaxLength(50) secret: string;
}

export class ReplyDto {
  @IsString() @MinLength(1) @MaxLength(5000) body: string;
}

export class WithdrawDto {
  @IsIn(['WITHDRAW', 'DELETE']) mode: 'WITHDRAW' | 'DELETE';
}

export class SemaFileDto {
  @IsOptional() @IsString() @MaxLength(80) label?: string;
  @IsString() @MaxLength(100) mimeType: string;
  @IsOptional() @IsString() @Length(64, 64) sha256?: string;
  @IsOptional() @IsInt() @Min(0) sizeBytes?: number;
  @IsOptional() @IsString() @MaxLength(14_000_000) contentBase64?: string;
}

export class SemaItemDto {
  @IsOptional() @IsString() @MaxLength(10000) description?: string;
  @IsOptional() @IsString() @MaxLength(200) dateText?: string;
  @IsOptional() @IsString() @MaxLength(100) onlinePlatform?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => SemaFileDto) files?: SemaFileDto[];
}

/** UC-SEMA-016: only what the user previewed and confirmed. Nothing is pre-selected on the client. */
export class SemaShareDto {
  @IsBoolean() consentC7: boolean;
  @IsBoolean() confirmedAfterPreview: boolean;
  @IsIn(['REMOVED', 'ORIGINAL']) metadataChoice: 'REMOVED' | 'ORIGINAL';
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => SemaItemDto) items: SemaItemDto[];
}
