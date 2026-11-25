import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpsertCounselorDto {
  @ApiProperty({ description: '真实姓名' })
  @IsString()
  @Length(2, 32)
  realName: string;

  @ApiPropertyOptional({ description: '性别' })
  @IsOptional()
  @IsString()
  @Length(0, 8)
  gender?: string;

  @ApiPropertyOptional({ description: '头像' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  avatarUrl?: string;

  @ApiPropertyOptional({ description: '职称' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  title?: string;

  @ApiPropertyOptional({ description: '个人简介' })
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  intro?: string;

  @ApiPropertyOptional({ description: '从业年限' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(60)
  years?: number;

  @ApiPropertyOptional({ description: '流派' })
  @IsOptional()
  @IsString()
  @Length(0, 128)
  style?: string;

  @ApiPropertyOptional({ description: '擅长标签', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: '证书类型' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  certType?: string;

  @ApiPropertyOptional({ description: '证书编号（加密存储，不回传明文）' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  certNo?: string;

  @ApiPropertyOptional({ description: '证书照片 URL 列表', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  certFiles?: string[];

  @ApiPropertyOptional({ description: '执业证书编号' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  credentialNo?: string;

  @ApiPropertyOptional({ description: '资质到期时间' })
  @IsOptional()
  @IsDateString()
  credentialExpireAt?: string;
}

export class ReviewCounselorDto {
  @ApiPropertyOptional({ description: '审核意见' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  remark?: string;
}

export class SuspendCounselorDto {
  @ApiProperty({ description: '停用或恢复', enum: ['suspend', 'resume'] })
  @IsIn(['suspend', 'resume'])
  action: 'suspend' | 'resume';

  @ApiPropertyOptional({ description: '原因' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  remark?: string;
}

export class RenewCounselorDto {
  @ApiProperty({ description: '新执业证书编号' })
  @IsString()
  @Length(1, 64)
  credentialNo: string;

  @ApiProperty({ description: '新到期时间' })
  @IsDateString()
  credentialExpireAt: string;

  @ApiPropertyOptional({ description: '证书照片', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  certFiles?: string[];
}

export class ListCounselorsQueryDto {
  @ApiPropertyOptional({ description: '页码' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ description: '每页数量' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @ApiPropertyOptional({ description: '状态筛选' })
  @IsOptional()
  @IsIn(['draft', 'pending', 'approved', 'rejected', 'active', 'suspended'])
  status?: string;

  @ApiPropertyOptional({ description: '姓名/手机号关键字' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  keyword?: string;
}

export class CreateOfferingDto {
  @ApiProperty({ description: '服务标题' })
  @IsString()
  @Length(2, 128)
  title: string;

  @ApiPropertyOptional({ description: '服务类型', enum: ['single', 'package', 'text'] })
  @IsOptional()
  @IsIn(['single', 'package', 'text'])
  type?: 'single' | 'package' | 'text';

  @ApiPropertyOptional({ description: '时长（分钟）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(15)
  @Max(240)
  durationMin?: number;

  @ApiProperty({ description: '价格（分）' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceCent: number;

  @ApiPropertyOptional({ description: '原价（分）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  originalPriceCent?: number;

  @ApiPropertyOptional({ description: '描述' })
  @IsOptional()
  @IsString()
  @Length(0, 1024)
  description?: string;

  @ApiPropertyOptional({ description: '封面' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  coverUrl?: string;

  @ApiPropertyOptional({ description: '标签', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class UpdateOfferingDto {
  @ApiPropertyOptional({ description: '服务标题' })
  @IsOptional()
  @IsString()
  @Length(2, 128)
  title?: string;

  @ApiPropertyOptional({ description: '服务类型' })
  @IsOptional()
  @IsIn(['single', 'package', 'text'])
  type?: 'single' | 'package' | 'text';

  @ApiPropertyOptional({ description: '时长（分钟）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(15)
  @Max(240)
  durationMin?: number;

  @ApiPropertyOptional({ description: '价格（分）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceCent?: number;

  @ApiPropertyOptional({ description: '原价（分）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  originalPriceCent?: number;

  @ApiPropertyOptional({ description: '描述' })
  @IsOptional()
  @IsString()
  @Length(0, 1024)
  description?: string;

  @ApiPropertyOptional({ description: '封面' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  coverUrl?: string;

  @ApiPropertyOptional({ description: '标签', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class ListOfferingsQueryDto {
  @ApiPropertyOptional({ description: '页码' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ description: '每页数量' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @ApiPropertyOptional({ description: '状态' })
  @IsOptional()
  @IsIn(['draft', 'pending', 'approved', 'rejected', 'offline'])
  status?: string;

  @ApiPropertyOptional({ description: '咨询师 ID' })
  @IsOptional()
  @IsString()
  @Length(0, 32)
  counselorId?: string;

  @ApiPropertyOptional({ description: '关键字' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  keyword?: string;
}

export class ReviewOfferingDto {
  @ApiPropertyOptional({ description: '审核意见' })
  @IsOptional()
  @IsString()
  @Length(0, 512)
  remark?: string;
}
