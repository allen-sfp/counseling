import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../../common/types/auth-principal';
import { RequestMeta } from '../../../common/utils/request-meta.util';
import { PermissionSystem } from '../../../database/entities/sys-role.entity';
import { CreateRoleDto, UpdateRoleDto, UpdateRolePermissionsDto } from '../dto/permission.dto';
import { RoleService, RoleView } from '../role.service';

@ApiTags('运营系统 · 角色管理（A2）')
@Controller('o/roles')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Get()
  @RequirePermissions('system:role:manage')
  @ApiOperation({ summary: '角色列表' })
  list(@Query('system') system?: string): Promise<RoleView[]> {
    const filter = system === 'admin' || system === 'counselor' ? (system as PermissionSystem) : undefined;
    return this.roleService.list(filter);
  }

  @Get(':code')
  @RequirePermissions('system:role:manage')
  @ApiOperation({ summary: '角色详情（含权限点）' })
  detail(@Param('code') code: string) {
    return this.roleService.detail(code);
  }

  @Post()
  @RequirePermissions('system:role:manage')
  @ApiOperation({ summary: '创建角色（A2-03 不得超权授权）' })
  create(
    @Body() dto: CreateRoleDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.roleService.create(dto, operator, meta);
  }

  @Put(':code')
  @RequirePermissions('system:role:manage')
  @ApiOperation({ summary: '更新角色' })
  update(
    @Param('code') code: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.roleService.update(code, dto, operator, meta);
  }

  @Put(':code/permissions')
  @RequirePermissions('system:role:manage')
  @ApiOperation({ summary: '调整角色权限（全量替换，即时生效）' })
  setPermissions(
    @Param('code') code: string,
    @Body() dto: UpdateRolePermissionsDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.roleService.setPermissions(code, dto.permissions, operator, meta);
  }

  @Delete(':code')
  @RequirePermissions('system:role:manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '删除角色（A2-04 预置不可删 / A2-05 引用保护）' })
  async remove(
    @Param('code') code: string,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ): Promise<void> {
    await this.roleService.remove(code, operator, meta);
  }
}
