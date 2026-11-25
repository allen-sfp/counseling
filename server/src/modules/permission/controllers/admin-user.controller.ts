import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../../common/types/auth-principal';
import { RequestMeta } from '../../../common/utils/request-meta.util';
import { AdminUserService } from '../admin-user.service';
import {
  CreateAdminUserDto,
  ListAdminUsersQueryDto,
  UpdateAdminUserRolesDto,
  UpdateAdminUserStatusDto,
} from '../dto/permission.dto';

@ApiTags('运营系统 · 后台账号（A1）')
@Controller('o/admin-users')
export class AdminUserController {
  constructor(private readonly adminUserService: AdminUserService) {}

  @Get()
  @RequirePermissions('system:user:manage')
  @ApiOperation({ summary: '后台账号列表（含角色）' })
  list(@Query() query: ListAdminUsersQueryDto) {
    return this.adminUserService.list(query);
  }

  @Post()
  @RequirePermissions('system:user:manage')
  @ApiOperation({ summary: '开通后台账号（A1-03 入驻自动建号可复用）' })
  create(
    @Body() dto: CreateAdminUserDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.adminUserService.create(dto, operator, meta);
  }

  @Patch(':userId/status')
  @RequirePermissions('system:user:manage')
  @ApiOperation({ summary: '启用/停用账号（A1-05 停用即时失效）' })
  updateStatus(
    @Param('userId') userId: string,
    @Body() dto: UpdateAdminUserStatusDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.adminUserService.updateStatus(userId, dto.status, operator, meta);
  }

  @Put(':userId/roles')
  @RequirePermissions('system:user:manage')
  @ApiOperation({ summary: '调整账号角色（A2-03/A2-06 校验）' })
  updateRoles(
    @Param('userId') userId: string,
    @Body() dto: UpdateAdminUserRolesDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.adminUserService.updateRoles(userId, dto, operator, meta);
  }
}
