import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PHONE_PATTERN } from '../../auth/dto/auth.dto';

export const ROLE_CODE_PATTERN = /^[a-z][a-z0-9_]{1,63}$/;
export const PERMISSION_CODE_PATTERN = /^[a-z][a-z0-9_:]{1,95}$/;
export const MENU_CODE_PATTERN = /^[a-z][a-z0-9_:]{1,95}$/;
export const RESOURCE_CODE_PATTERN = /^[a-z][a-z0-9_:]{1,95}$/;

export class CreateRoleDto {
  @ApiProperty({ description: '角色码，全局唯一', example: 'auditor' })
  @Matches(ROLE_CODE_PATTERN, { message: '角色码仅允许小写字母/数字/下划线' })
  code: string;

  @ApiProperty({ description: '角色名称', example: '审计专员' })
  @IsString()
  @Length(1, 64)
  name: string;

  @ApiProperty({ description: '所属系统', enum: ['admin', 'counselor'] })
  @IsIn(['admin', 'counselor'])
  system: 'admin' | 'counselor';

  @ApiProperty({ description: '数据范围（A2-02）：admin 系统只能 all，counselor 系统只能 tenant', enum: ['all', 'tenant'] })
  @IsIn(['all', 'tenant'])
  dataScope: 'all' | 'tenant';

  @ApiPropertyOptional({ description: '说明' })
  @IsOptional()
  @IsString()
  @Length(0, 255)
  description?: string;

  @ApiPropertyOptional({ description: '初始权限点清单；受操作者自身权限约束（A2-03）', type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissions?: string[];
}

export class UpdateRoleDto {
  @ApiPropertyOptional({ description: '角色名称' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  name?: string;

  @ApiPropertyOptional({ description: '数据范围（预置角色不可改）' })
  @IsOptional()
  @IsIn(['all', 'tenant'])
  dataScope?: 'all' | 'tenant';

  @ApiPropertyOptional({ description: '说明' })
  @IsOptional()
  @IsString()
  @Length(0, 255)
  description?: string;
}

export class UpdateRolePermissionsDto {
  @ApiProperty({ description: '权限点清单（全量替换）', type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissions: string[];
}

export class CreatePermissionDto {
  @ApiProperty({ description: '权限码，全局唯一（A3-04）', example: 'order:refund:view' })
  @Matches(PERMISSION_CODE_PATTERN, { message: '权限码仅允许小写字母/数字/下划线/冒号' })
  code: string;

  @ApiProperty({ description: '权限名称' })
  @IsString()
  @Length(1, 64)
  name: string;

  @ApiProperty({ description: '级别：menu 菜单级 / action 操作级（A3-01）', enum: ['menu', 'action'] })
  @IsIn(['menu', 'action'])
  level: 'menu' | 'action';

  @ApiProperty({ description: '所属系统', enum: ['admin', 'counselor'] })
  @IsIn(['admin', 'counselor'])
  system: 'admin' | 'counselor';

  @ApiPropertyOptional({ description: '说明' })
  @IsOptional()
  @IsString()
  @Length(0, 255)
  description?: string;
}

export class UpdatePermissionDto {
  @ApiPropertyOptional({ description: '权限名称' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  name?: string;

  @ApiPropertyOptional({ description: '说明' })
  @IsOptional()
  @IsString()
  @Length(0, 255)
  description?: string;
}

export class CreateMenuDto {
  @ApiProperty({ description: '菜单码，全局唯一', example: 'admin:report' })
  @Matches(MENU_CODE_PATTERN, { message: '菜单码仅允许小写字母/数字/下划线/冒号' })
  code: string;

  @ApiProperty({ description: '菜单名称' })
  @IsString()
  @Length(1, 64)
  name: string;

  @ApiProperty({ description: '前端路由路径', example: '/reports' })
  @IsString()
  @Length(1, 128)
  path: string;

  @ApiPropertyOptional({ description: '图标名（Element Plus）' })
  @IsOptional()
  @IsString()
  @Length(0, 64)
  icon?: string;

  @ApiPropertyOptional({ description: '排序，小在前' })
  @IsOptional()
  @IsInt()
  sort?: number;

  @ApiPropertyOptional({ description: '父菜单码' })
  @IsOptional()
  @IsString()
  @Length(1, 96)
  parentCode?: string;

  @ApiProperty({ description: '所属系统', enum: ['admin', 'counselor'] })
  @IsIn(['admin', 'counselor'])
  system: 'admin' | 'counselor';

  @ApiProperty({ description: '绑定的菜单级权限点（A4-02 必填）', example: 'menu:dashboard' })
  @Matches(PERMISSION_CODE_PATTERN, { message: '权限码格式不正确' })
  permCode: string;
}

export class UpdateMenuDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 64) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 128) path?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 64) icon?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() sort?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 96) parentCode?: string;
  @ApiPropertyOptional() @IsOptional() @Matches(PERMISSION_CODE_PATTERN) permCode?: string;
  @ApiPropertyOptional({ enum: ['enabled', 'disabled'] })
  @IsOptional()
  @IsIn(['enabled', 'disabled'])
  status?: 'enabled' | 'disabled';
}

export class CreateResourceDto {
  @ApiProperty({ description: '资源码，全局唯一', example: 'order:detail' })
  @Matches(RESOURCE_CODE_PATTERN, { message: '资源码仅允许小写字母/数字/下划线/冒号' })
  code: string;

  @ApiProperty({ description: 'HTTP 方法', enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] })
  @IsIn(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

  @ApiProperty({ description: '接口路径（带 /api 前缀，支持 :param）', example: '/api/o/orders/:orderId' })
  @IsString()
  @Length(1, 160)
  path: string;

  @ApiProperty({ description: '绑定的操作级权限点（A5-02）' })
  @Matches(PERMISSION_CODE_PATTERN, { message: '权限码格式不正确' })
  permCode: string;

  @ApiPropertyOptional({ description: '风险级别：sensitive 仅平台管理员可访问（A5-04）', enum: ['normal', 'sensitive'] })
  @IsOptional()
  @IsIn(['normal', 'sensitive'])
  riskLevel?: 'normal' | 'sensitive';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 255)
  description?: string;
}

export class UpdateResourceDto {
  @ApiPropertyOptional({ enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] })
  @IsOptional()
  @IsIn(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 160) path?: string;
  @ApiPropertyOptional() @IsOptional() @Matches(PERMISSION_CODE_PATTERN) permCode?: string;
  @ApiPropertyOptional({ enum: ['normal', 'sensitive'] })
  @IsOptional()
  @IsIn(['normal', 'sensitive'])
  riskLevel?: 'normal' | 'sensitive';
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(0, 255) description?: string;
  @ApiPropertyOptional({ enum: ['enabled', 'disabled'] })
  @IsOptional()
  @IsIn(['enabled', 'disabled'])
  status?: 'enabled' | 'disabled';
}

export class CreateAdminUserDto {
  @ApiProperty({ description: '手机号（登录凭证）', example: '13800138001' })
  @Matches(PHONE_PATTERN, { message: '手机号格式不正确' })
  phone: string;

  @ApiPropertyOptional({ description: '昵称' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  nickname?: string;

  @ApiProperty({ description: '身份态', enum: ['admin', 'operator'] })
  @IsIn(['admin', 'operator'])
  identityType: 'admin' | 'operator';

  @ApiPropertyOptional({ description: '初始角色；不传按身份授予默认角色（A1-03）', type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  roles?: string[];
}

export class UpdateAdminUserStatusDto {
  @ApiProperty({ description: '账号状态：disabled 即时失效（A1-05）', enum: ['active', 'disabled'] })
  @IsIn(['active', 'disabled'])
  status: 'active' | 'disabled';
}

export class UpdateAdminUserRolesDto {
  @ApiProperty({ description: '角色清单（全量替换）', type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  roles: string[];
}

export class PageQueryDto {
  @ApiPropertyOptional({ description: '页码，从 1 开始', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ description: '每页条数，最大 100', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export class ListAdminUsersQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: '手机号或昵称关键字' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  keyword?: string;

  @ApiPropertyOptional({ enum: ['active', 'disabled'] })
  @IsOptional()
  @IsIn(['active', 'disabled'])
  status?: 'active' | 'disabled';
}

export class AuditLogQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: '动作，支持前缀匹配（如 perm.）' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  action?: string;

  @ApiPropertyOptional({ description: '操作者 user_id' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  actor?: string;

  @ApiPropertyOptional({ enum: ['success', 'denied', 'failed'] })
  @IsOptional()
  @IsIn(['success', 'denied', 'failed'])
  result?: 'success' | 'denied' | 'failed';

  @ApiPropertyOptional({ description: '起始时间（ISO8601）' })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({ description: '截止时间（ISO8601）' })
  @IsOptional()
  @IsString()
  to?: string;
}

export class MenuDeniedDto {
  @ApiProperty({ description: '被越权访问的菜单码', example: 'admin:system:audit' })
  @IsString()
  @Length(1, 96)
  menuCode: string;

  @ApiPropertyOptional({ description: '实际访问的前端路由' })
  @IsOptional()
  @IsString()
  @Length(1, 128)
  path?: string;
}
