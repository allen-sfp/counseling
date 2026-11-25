import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../../common/types/auth-principal';
import { RequestMeta } from '../../../common/utils/request-meta.util';
import { PermissionSystem } from '../../../database/entities/sys-role.entity';
import { CreatePermissionDto, UpdatePermissionDto } from '../dto/permission.dto';
import { PermissionDefService, PermissionView } from '../permission-def.service';

@ApiTags('运营系统 · 权限点（A3）')
@Controller('o/permissions')
export class PermissionController {
  constructor(private readonly permissionDefService: PermissionDefService) {}

  @Get()
  @RequirePermissions('system:permission:manage')
  @ApiOperation({ summary: '权限点清单（menu/action 两级）' })
  list(
    @Query('system') system?: string,
    @Query('level') level?: string,
  ): Promise<PermissionView[]> {
    return this.permissionDefService.list({
      system:
        system === 'admin' || system === 'counselor' ? (system as PermissionSystem) : undefined,
      level: level === 'menu' || level === 'action' ? level : undefined,
    });
  }

  @Post()
  @RequirePermissions('system:permission:manage')
  @ApiOperation({ summary: '创建权限点（A3-04 业务码全局唯一）' })
  create(
    @Body() dto: CreatePermissionDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.permissionDefService.create(dto, operator, meta);
  }

  @Put(':code')
  @RequirePermissions('system:permission:manage')
  @ApiOperation({ summary: '更新权限点' })
  update(
    @Param('code') code: string,
    @Body() dto: UpdatePermissionDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.permissionDefService.update(code, dto, operator, meta);
  }

  @Delete(':code')
  @RequirePermissions('system:permission:manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '删除权限点（A3-05 引用保护）' })
  async remove(
    @Param('code') code: string,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ): Promise<void> {
    await this.permissionDefService.remove(code, operator, meta);
  }
}
