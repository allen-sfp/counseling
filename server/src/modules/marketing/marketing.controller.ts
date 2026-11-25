import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  ApproveMarketingDto,
  CreateMarketingConfigDto,
  ListMarketingConfigsQueryDto,
  RejectMarketingDto,
  UpdateMarketingConfigDto,
} from './marketing.dto';
import { MarketingService } from './marketing.service';

@ApiTags('运营系统 · 营销配置审批（P3/P6）')
@ApiBearerAuth()
@Controller('o/marketing-configs')
export class MarketingAdminController {
  constructor(private readonly marketing: MarketingService) {}

  @Get()
  @RequirePermissions('marketing:view')
  @ApiOperation({ summary: '营销配置列表' })
  list(@Query() query: ListMarketingConfigsQueryDto) {
    return this.marketing.list(query);
  }

  @Post()
  @RequirePermissions('marketing:submit')
  @ApiOperation({ summary: '创建营销配置（合规拦截）' })
  create(
    @Body() dto: CreateMarketingConfigDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.marketing.create(dto, operator, meta);
  }

  @Put(':configId')
  @RequirePermissions('marketing:submit')
  @ApiOperation({ summary: '更新营销配置（仅草稿/已驳回）' })
  update(
    @Param('configId') configId: string,
    @Body() dto: UpdateMarketingConfigDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.marketing.update(configId, dto, operator, meta);
  }

  @Post(':configId/submit')
  @RequirePermissions('marketing:submit')
  @ApiOperation({ summary: '提交审批（合规扫描，版本 +1）' })
  submit(@Param('configId') configId: string, @CurrentUser() operator: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.marketing.submit(configId, operator, meta);
  }

  @Post(':configId/approve')
  @RequirePermissions('marketing:approve')
  @ApiOperation({ summary: '审批通过（创建人≠审批人）' })
  approve(
    @Param('configId') configId: string,
    @Body() dto: ApproveMarketingDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.marketing.approve(configId, dto, operator, meta);
  }

  @Post(':configId/reject')
  @RequirePermissions('marketing:approve')
  @ApiOperation({ summary: '审批驳回' })
  reject(
    @Param('configId') configId: string,
    @Body() dto: RejectMarketingDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.marketing.reject(configId, dto, operator, meta);
  }

  @Post(':configId/offline')
  @RequirePermissions('marketing:approve')
  @ApiOperation({ summary: '下架营销配置' })
  offline(@Param('configId') configId: string, @CurrentUser() operator: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.marketing.offline(configId, operator, meta);
  }
}

@ApiTags('C 端 · 活动（P3）')
@Controller('c/marketing')
export class MarketingClientController {
  constructor(private readonly marketing: MarketingService) {}

  @Public()
  @Get('offers')
  @ApiOperation({ summary: '生效中的营销活动（无需登录）' })
  offers() {
    return this.marketing.activeOffers();
  }
}
