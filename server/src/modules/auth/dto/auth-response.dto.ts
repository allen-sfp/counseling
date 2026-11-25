import { ApiProperty } from '@nestjs/swagger';
import { IdentityType, TokenPair } from '../../../common/types/auth-principal';

export class UserView {
  @ApiProperty() userId: string;
  @ApiProperty({ nullable: true }) nickname: string | null;
  @ApiProperty({ nullable: true }) avatarUrl: string | null;
  @ApiProperty({ nullable: true, description: '脱敏手机号，如 138****8000' }) phoneMasked: string | null;
  @ApiProperty({ enum: ['active', 'disabled'] }) status: string;
  @ApiProperty({ description: '注册时间（C 端「相识日期」）' }) createdAt: Date;
  @ApiProperty({ description: '身份态列表（G-28）', type: 'array', items: { type: 'object' } })
  identities: { identityType: IdentityType; tenantId: string }[];
}

export class AuthSessionDto {
  @ApiProperty({ description: '令牌对' }) tokens: TokenPair;
  @ApiProperty({ type: UserView }) user: UserView;
  @ApiProperty({ description: '是否本次新注册' }) isNewUser: boolean;
}

export class RefreshResultDto {
  @ApiProperty({ description: '新的令牌对' }) tokens: TokenPair;
}

export class SmsCodeResultDto {
  @ApiProperty({ description: '验证码有效期（秒）' }) ttlSeconds: number;
  @ApiProperty({ description: '开发/测试环境下直出验证码，生产不返回', required: false }) devCode?: string;
}

export class MeDto extends UserView {
  @ApiProperty({ description: '当前会话生效的角色码', type: 'array', items: { type: 'string' } })
  roles: string[];

  @ApiProperty({ description: '全局权限版本，变更后前端应刷新 me（A4-05）' })
  permVer: number;

  @ApiProperty({ description: '权限点清单（A4-03 动态菜单与按钮控制）', type: 'array', items: { type: 'string' } })
  permissions: string[];

  @ApiProperty({ description: '当前身份可见菜单树（A4-03）', type: 'array', items: { type: 'object' } })
  menus: {
    code: string;
    name: string;
    path: string;
    icon: string | null;
    sort: number;
    children: unknown[];
  }[];
}
