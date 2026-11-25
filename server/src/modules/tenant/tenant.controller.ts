import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { ListTenantsQueryDto } from './tenant.dto';
import { TenantService } from './tenant.service';

@ApiTags('运营系统 · 租户（G-01/O1）')
@ApiBearerAuth()
@Controller('o/tenants')
export class TenantAdminController {
  constructor(private readonly tenants: TenantService) {}

  @Get()
  @RequirePermissions('menu:tenant')
  @ApiOperation({ summary: '租户列表（入驻审核通过自动创建）' })
  list(@Query() query: ListTenantsQueryDto) {
    return this.tenants.list(query);
  }
}
