import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../../common/types/auth-principal';
import { RequestMeta } from '../../../common/utils/request-meta.util';
import { PermissionSystem } from '../../../database/entities/sys-role.entity';
import { CreateMenuDto, UpdateMenuDto } from '../dto/permission.dto';
import { MenuService, MenuView } from '../menu.service';

@ApiTags('运营系统 · 菜单管理（A4）')
@Controller('o/menus')
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Get()
  @RequirePermissions('system:menu:manage')
  @ApiOperation({ summary: '菜单树（两套系统）' })
  list(@Query('system') system?: string): Promise<MenuView[]> {
    const filter = system === 'admin' || system === 'counselor' ? (system as PermissionSystem) : undefined;
    return this.menuService.list(filter);
  }

  @Post()
  @RequirePermissions('system:menu:manage')
  @ApiOperation({ summary: '创建菜单（A4-02 必须绑定菜单级权限点）' })
  create(
    @Body() dto: CreateMenuDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.menuService.create(dto, operator, meta);
  }

  @Put(':code')
  @RequirePermissions('system:menu:manage')
  @ApiOperation({ summary: '更新菜单（A4-05 即时生效）' })
  update(
    @Param('code') code: string,
    @Body() dto: UpdateMenuDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.menuService.update(code, dto, operator, meta);
  }

  @Delete(':code')
  @RequirePermissions('system:menu:manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '删除菜单' })
  async remove(
    @Param('code') code: string,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ): Promise<void> {
    await this.menuService.remove(code, operator, meta);
  }
}
