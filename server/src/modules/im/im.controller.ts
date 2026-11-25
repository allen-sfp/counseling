import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  CreateCounselorImSessionDto,
  CreateImSessionDto,
  ListImMessagesQueryDto,
  ListImSessionsQueryDto,
  RiskMessagesQueryDto,
  SendImMessageDto,
} from './im.dto';
import { ImService } from './im.service';

@ApiTags('C 端 · 消息（C6）')
@ApiBearerAuth()
@Controller('c/im')
export class ImClientController {
  constructor(private readonly im: ImService) {}

  @Post('sessions')
  @ApiOperation({ summary: '进入与咨询师的会话（存在则复用）' })
  open(
    @Body() dto: CreateImSessionDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.im.ensureSession(dto, principal, meta);
  }

  @Get('sessions')
  @ApiOperation({ summary: '我的会话列表' })
  sessions(@CurrentUser() principal: AuthPrincipal) {
    return this.im.clientSessions(principal);
  }

  @Get('unread-count')
  @ApiOperation({ summary: '未读消息总数' })
  unread(@CurrentUser() principal: AuthPrincipal) {
    return this.im.unreadCount(principal, 'client');
  }

  @Get('sessions/:sessionId/messages')
  @ApiOperation({ summary: '会话消息（倒序游标分页）' })
  messages(
    @Param('sessionId') sessionId: string,
    @Query() query: ListImMessagesQueryDto,
    @CurrentUser() principal: AuthPrincipal,
  ) {
    return this.im.messages(sessionId, query, principal, 'client');
  }

  @Post('sessions/:sessionId/messages')
  @ApiOperation({ summary: '发送消息（加密存储 + 危机词检测）' })
  send(
    @Param('sessionId') sessionId: string,
    @Body() dto: SendImMessageDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.im.send(sessionId, dto, principal, 'client', meta);
  }

  @Post('sessions/:sessionId/read')
  @ApiOperation({ summary: '标记会话已读' })
  read(@Param('sessionId') sessionId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.im.markRead(sessionId, principal, 'client');
  }
}

@ApiTags('咨询师端 · 消息（Z8）')
@ApiBearerAuth()
@Controller('z/im')
export class ImCounselorController {
  constructor(private readonly im: ImService) {}

  @Get('sessions')
  @ApiOperation({ summary: '咨询师会话列表' })
  sessions(@CurrentUser() principal: AuthPrincipal) {
    return this.im.counselorSessions(principal);
  }

  @Post('sessions')
  @ApiOperation({ summary: '主动发起会话' })
  open(
    @Body() dto: CreateCounselorImSessionDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.im.ensureCounselorSession(dto.userId, principal, meta);
  }

  @Get('unread-count')
  @ApiOperation({ summary: '未读消息总数' })
  unread(@CurrentUser() principal: AuthPrincipal) {
    return this.im.unreadCount(principal, 'counselor');
  }

  @Get('sessions/:sessionId/messages')
  @ApiOperation({ summary: '会话消息（倒序游标分页）' })
  messages(
    @Param('sessionId') sessionId: string,
    @Query() query: ListImMessagesQueryDto,
    @CurrentUser() principal: AuthPrincipal,
  ) {
    return this.im.messages(sessionId, query, principal, 'counselor');
  }

  @Post('sessions/:sessionId/messages')
  @ApiOperation({ summary: '发送消息（加密存储 + 危机词检测）' })
  send(
    @Param('sessionId') sessionId: string,
    @Body() dto: SendImMessageDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.im.send(sessionId, dto, principal, 'counselor', meta);
  }

  @Post('sessions/:sessionId/read')
  @ApiOperation({ summary: '标记会话已读' })
  read(@Param('sessionId') sessionId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.im.markRead(sessionId, principal, 'counselor');
  }

  @Post('sessions/:sessionId/close')
  @ApiOperation({ summary: '结束会话' })
  close(
    @Param('sessionId') sessionId: string,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.im.closeSession(sessionId, principal, meta);
  }
}

@ApiTags('运营系统 · 会话与风险干预（O2/O4）')
@ApiBearerAuth()
@Controller('o/im')
export class ImAdminController {
  constructor(private readonly im: ImService) {}

  @Get('sessions')
  @RequirePermissions('content:review')
  @ApiOperation({ summary: '全部会话列表' })
  sessions(@Query() query: ListImSessionsQueryDto) {
    return this.im.adminSessions(query);
  }

  @Get('risk-messages')
  @RequirePermissions('content:review')
  @ApiOperation({ summary: '危机消息预警列表（解密查看，留痕审计）' })
  risks(@Query() query: RiskMessagesQueryDto) {
    return this.im.riskMessages(query);
  }
}
