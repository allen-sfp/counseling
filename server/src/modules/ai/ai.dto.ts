import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';

export class AiHistoryDto {
  @ApiProperty({ enum: ['user', 'assistant'] })
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @Length(1, 1000)
  content: string;
}

export class AiChatDto {
  @ApiPropertyOptional({ maxLength: 64, description: '单次会话 id；不传则服务端新建' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  sessionId?: string;

  @ApiProperty({ maxLength: 1000, description: '用户本轮输入' })
  @IsString()
  @Length(1, 1000)
  message: string;

  @ApiPropertyOptional({ type: [AiHistoryDto], maxItems: 12, description: '单次会话内上下文，不落库' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => AiHistoryDto)
  history?: AiHistoryDto[];
}
