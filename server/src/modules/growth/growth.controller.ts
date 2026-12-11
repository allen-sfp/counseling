import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { NotificationService } from '../shared/notification.service';
import {
  CreateChannelDto,
  ListChannelsQueryDto,
  ResolveAttributionDto,
  TrackEventDto,
  UpdateChannelDto,
} from './growth.dto';
import { GrowthService } from './growth.service';

/** 逗号分隔的查询参数 → 去空白、去空值的数组 */
function parseTypeList(raw?: string): string[] | undefined {
  const list = (raw ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return list.length ? list : undefined;
}

@ApiTags('运营系统 · 渠道码（G-08）')
@Controller('o/channels')
export class ChannelController {
  constructor(private readonly growth: GrowthService) {}

  @Get()
  @RequirePermissions('channel:view')
  @ApiOperation({ summary: '渠道列表（含转化与 ROI 基础数据）' })
  list(@Query() query: ListChannelsQueryDto) {
    return this.growth.list(query);
  }

  @Post()
  @RequirePermissions('channel:manage')
  @ApiOperation({ summary: '创建渠道码（小红书笔记发布自动生成可复用）' })
  create(
    @Body() dto: CreateChannelDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.growth.create(dto, operator, meta);
  }

  @Put(':channelId')
  @RequirePermissions('channel:manage')
  @ApiOperation({ summary: '更新渠道（成本、状态、落地页）' })
  update(
    @Param('channelId') channelId: string,
    @Body() dto: UpdateChannelDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.growth.update(channelId, dto, operator, meta);
  }
}

@ApiTags('运营系统 · 归因分析（O4/X5）')
@Controller('o/attribution')
export class AttributionAdminController {
  constructor(private readonly growth: GrowthService) {}

  @Get('roi')
  @RequirePermissions('attribution:view')
  @ApiOperation({ summary: '渠道 ROI 报表（投入产出比、转化率、客单价）' })
  roi() {
    return this.growth.roi();
  }

  @Get('funnel')
  @RequirePermissions('attribution:view')
  @ApiOperation({ summary: '全站转化漏斗：点击→注册→测评→支付' })
  funnel() {
    return this.growth.funnel();
  }
}

@ApiTags('底座 · 埋点与归因')
@Controller('g')
export class GrowthGatewayController {
  constructor(private readonly growth: GrowthService) {}

  @Public()
  @Post('events')
  @ApiOperation({ summary: '埋点上报（event_id 幂等，游客可用）' })
  track(
    @Body() dto: TrackEventDto,
    @CurrentUser() principal?: AuthPrincipal,
  ) {
    return this.growth.recordEvent(dto, principal);
  }

  @Post('attribution/resolve')
  @ApiOperation({ summary: '落地页渠道码解析并写入首触归因' })
  resolve(@Body() dto: ResolveAttributionDto, @CurrentUser() principal: AuthPrincipal) {
    return this.growth.resolve(dto.code, principal);
  }
}

@ApiTags('底座 · 站内通知（C6）')
@Controller('g/notifications')
export class NotificationController {
  constructor(private readonly notifications: NotificationService) {}

  @Get()
  @ApiOperation({ summary: '我的通知列表' })
  list(
    @CurrentUser('sub') userId: string,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('excludeTypes') excludeTypes?: string,
  ) {
    return this.notifications.list(userId, {
      unreadOnly: unreadOnly === 'true',
      page: Number(page ?? 1),
      pageSize: Number(pageSize ?? 20),
      excludeTypes: parseTypeList(excludeTypes),
    });
  }

  @Get('unread-count')
  @ApiOperation({ summary: '未读数' })
  async unread(
    @CurrentUser('sub') userId: string,
    @Query('excludeTypes') excludeTypes?: string,
  ): Promise<{ count: number }> {
    return { count: await this.notifications.unreadCount(userId, parseTypeList(excludeTypes)) };
  }

  @Post('read-all')
  @ApiOperation({ summary: '全部标记已读' })
  async markAll(@CurrentUser('sub') userId: string): Promise<{ success: boolean }> {
    await this.notifications.markAllRead(userId);
    return { success: true };
  }

  @Post(':notificationId/read')
  @ApiOperation({ summary: '单条标记已读' })
  async markRead(
    @CurrentUser('sub') userId: string,
    @Param('notificationId') notificationId: string,
  ): Promise<{ success: boolean }> {
    await this.notifications.markRead(userId, notificationId);
    return { success: true };
  }
}
