import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

export const PHONE_PATTERN = /^1[3-9]\d{9}$/;

/** 微信小程序授权登录（C9） */
export class WxLoginDto {
  @ApiProperty({ description: 'wx.login 获取的临时 code', example: 'mock:demo-client' })
  @IsString()
  @Length(1, 128)
  code: string;

  @ApiPropertyOptional({ description: '小红书渠道码（G-31 归因用）', example: 'ch_xhs_001' })
  @IsOptional()
  @IsString()
  @Length(1, 32)
  channelId?: string;

  @ApiPropertyOptional({ description: '昵称（授权后回传）' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  nickname?: string;

  @ApiPropertyOptional({ description: '头像地址' })
  @IsOptional()
  @IsString()
  @Length(1, 512)
  avatarUrl?: string;
}

/** 手机号绑定（G-27） */
export class BindPhoneDto {
  @ApiProperty({ description: '手机号', example: '13800138000' })
  @Matches(PHONE_PATTERN, { message: '手机号格式不正确' })
  phone: string;

  @ApiProperty({ description: '短信验证码', example: '123456' })
  @Matches(/^\d{6}$/, { message: '验证码为 6 位数字' })
  code: string;
}

export type SmsScene = 'login' | 'bind';

/** 发送短信验证码 */
export class SendSmsCodeDto {
  @ApiProperty({ description: '手机号', example: '13800138000' })
  @Matches(PHONE_PATTERN, { message: '手机号格式不正确' })
  phone: string;

  @ApiPropertyOptional({ description: '场景：登录 / 绑定手机号', enum: ['login', 'bind'], default: 'login' })
  @IsOptional()
  @IsString()
  scene?: SmsScene;
}

/** 咨询师 / 运营后台登录（Z6、A1） */
export class BackendLoginDto {
  @ApiProperty({ description: '手机号', example: '13800138000' })
  @Matches(PHONE_PATTERN, { message: '手机号格式不正确' })
  phone: string;

  @ApiProperty({ description: '短信验证码', example: '123456' })
  @Matches(/^\d{6}$/, { message: '验证码为 6 位数字' })
  code: string;
}

/** 刷新令牌（轮换） */
export class RefreshTokenDto {
  @ApiProperty({ description: '登录返回的 refreshToken' })
  @IsString()
  @Length(10, 2048)
  refreshToken: string;
}

/** 退出登录 */
export class LogoutDto {
  @ApiPropertyOptional({ description: '登录返回的 refreshToken，传入则一并吊销' })
  @IsOptional()
  @IsString()
  @Length(10, 2048)
  refreshToken?: string;
}
