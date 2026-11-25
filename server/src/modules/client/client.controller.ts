import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  AddTimelineDto,
  CreateClientDto,
  CreateReminderDto,
  ListClientsQueryDto,
  ListRemindersQueryDto,
  UpdateClientDto,
} from './client.dto';
import { ClientService } from './client.service';

@ApiTags('咨询师端 · 来访者档案（Z2/C2）')
@ApiBearerAuth()
@Controller('z/clients')
export class ClientController {
  constructor(private readonly clients: ClientService) {}

  @Get()
  @ApiOperation({ summary: '来访者列表（风险与标签筛选）' })
  list(@CurrentUser() principal: AuthPrincipal, @Query() query: ListClientsQueryDto) {
    return this.clients.list(principal, query);
  }

  @Post()
  @ApiOperation({ summary: '建立来访者档案（笔记加密存储）' })
  create(
    @Body() dto: CreateClientDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.clients.create(dto, principal, meta);
  }

  @Get('reminders')
  @ApiOperation({ summary: '关怀提醒列表' })
  reminders(@CurrentUser() principal: AuthPrincipal, @Query() query: ListRemindersQueryDto) {
    return this.clients.listReminders(principal, query);
  }

  @Post('reminders')
  @ApiOperation({ summary: '创建关怀提醒（定时任务到点发送）' })
  createReminder(
    @Body() dto: CreateReminderDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.clients.createReminder(dto, principal, meta);
  }

  @Post('reminders/:reminderId/cancel')
  @ApiOperation({ summary: '取消关怀提醒' })
  cancelReminder(
    @Param('reminderId') reminderId: string,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.clients.cancelReminder(reminderId, principal, meta);
  }

  @Get(':profileId')
  @ApiOperation({ summary: '档案详情（解密笔记，敏感查看留痕）' })
  detail(
    @Param('profileId') profileId: string,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.clients.detail(profileId, principal, meta);
  }

  @Put(':profileId')
  @ApiOperation({ summary: '更新档案、标签与风险等级' })
  update(
    @Param('profileId') profileId: string,
    @Body() dto: UpdateClientDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.clients.update(profileId, dto, principal, meta);
  }

  @Post(':profileId/archive')
  @ApiOperation({ summary: '归档档案' })
  archive(
    @Param('profileId') profileId: string,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.clients.archive(profileId, principal, meta);
  }

  @Get(':profileId/timeline')
  @ApiOperation({ summary: '档案时间线（笔记/测评/预约/订单）' })
  timeline(
    @Param('profileId') profileId: string,
    @CurrentUser() principal: AuthPrincipal,
    @Query('type') type?: string,
  ) {
    return this.clients.timelineOf(profileId, principal, type);
  }

  @Post(':profileId/timeline')
  @ApiOperation({ summary: '追加时间线事件（加密存储）' })
  addTimeline(
    @Param('profileId') profileId: string,
    @Body() dto: AddTimelineDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.clients.addTimeline(profileId, dto, principal, meta);
  }
}
