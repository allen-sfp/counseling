import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../../common/types/auth-principal';
import { RequestMeta } from '../../../common/utils/request-meta.util';
import { CreateResourceDto, UpdateResourceDto } from '../dto/permission.dto';
import { ResourceService, ResourceView } from '../resource.service';

@ApiTags('运营系统 · 接口资源（A5）')
@Controller('o/resources')
export class ResourceController {
  constructor(private readonly resourceService: ResourceService) {}

  @Get()
  @RequirePermissions('system:resource:manage')
  @ApiOperation({ summary: '接口资源登记清单' })
  list(): Promise<ResourceView[]> {
    return this.resourceService.list();
  }

  @Post()
  @RequirePermissions('system:resource:manage')
  @ApiOperation({ summary: '登记接口资源（A5-02 必须绑定操作级权限点）' })
  create(
    @Body() dto: CreateResourceDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.resourceService.create(dto, operator, meta);
  }

  @Put(':code')
  @RequirePermissions('system:resource:manage')
  @ApiOperation({ summary: '更新接口资源（A5-06 变更留痕）' })
  update(
    @Param('code') code: string,
    @Body() dto: UpdateResourceDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.resourceService.update(code, dto, operator, meta);
  }

  @Delete(':code')
  @RequirePermissions('system:resource:manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '删除接口资源' })
  async remove(
    @Param('code') code: string,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ): Promise<void> {
    await this.resourceService.remove(code, operator, meta);
  }
}
