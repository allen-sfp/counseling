import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import {
  FeedbackCreateDto,
  FeedbackListQueryDto,
  FeedbackStatusDto,
} from './feedback.dto';
import { FeedbackService } from './feedback.service';

@ApiTags('小程序 · 问题反馈')
@ApiBearerAuth()
@Controller('c/feedback')
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Post()
  @ApiOperation({ summary: '提交问题反馈（类型 + 描述 + 可选联系方式）' })
  submit(@Body() dto: FeedbackCreateDto, @CurrentUser() principal: AuthPrincipal) {
    return this.feedback.submit(dto, principal);
  }
}

@ApiTags('运营系统 · 用户反馈')
@ApiBearerAuth()
@Controller('o/feedbacks')
export class FeedbackAdminController {
  constructor(private readonly feedback: FeedbackService) {}

  @Get()
  @RequirePermissions('feedback:view')
  @ApiOperation({ summary: '反馈列表（分页 + 状态筛选）' })
  list(@Query() query: FeedbackListQueryDto) {
    return this.feedback.list(query);
  }

  @Put(':feedbackId/status')
  @RequirePermissions('feedback:manage')
  @ApiOperation({ summary: '标记反馈处理状态' })
  updateStatus(@Param('feedbackId') feedbackId: string, @Body() dto: FeedbackStatusDto) {
    return this.feedback.updateStatus(feedbackId, dto.status);
  }
}
