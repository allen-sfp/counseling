import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  ApproveContentDto,
  CreateClassDto,
  CreateContentDto,
  ListContentsQueryDto,
  RejectContentDto,
  SaveProgressDto,
  UpdateClassDto,
  UpdateContentDto,
} from './content.dto';
import { ContentService } from './content.service';

@ApiTags('C 端 · 内容学习（C5）')
@ApiBearerAuth()
@Controller('c/learning')
export class LearningClientController {
  constructor(private readonly content: ContentService) {}

  @Get('classes')
  @ApiOperation({ summary: '已发布班级与我的学习进度' })
  classes(@CurrentUser() principal: AuthPrincipal) {
    return this.content.publishedClasses(principal);
  }

  @Get('classes/:classId')
  @ApiOperation({ summary: '班级详情（含内容与我的进度）' })
  classDetail(@Param('classId') classId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.content.classDetail(classId, principal);
  }

  @Get('contents')
  @ApiOperation({ summary: '内容广场（已发布）' })
  feed(@Query() query: ListContentsQueryDto) {
    return this.content.contentFeed(query);
  }

  @Get('contents/:contentId')
  @ApiOperation({ summary: '内容详情（浏览计数）' })
  detail(@Param('contentId') contentId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.content.contentDetail(contentId, principal);
  }

  @Post('contents/:contentId/progress')
  @ApiOperation({ summary: '上报学习进度（≥90% 记完成）' })
  progress(
    @Param('contentId') contentId: string,
    @Body() dto: SaveProgressDto,
    @CurrentUser() principal: AuthPrincipal,
  ) {
    return this.content.saveProgress(contentId, dto, principal);
  }

  @Get('my')
  @ApiOperation({ summary: '我的学习（最近学习内容）' })
  mine(@CurrentUser() principal: AuthPrincipal) {
    return this.content.myLearning(principal);
  }
}

@ApiTags('咨询师端 · 班级与内容创作（C5/Z7）')
@ApiBearerAuth()
@Controller('z/classes')
export class ContentCounselorClassController {
  constructor(private readonly content: ContentService) {}

  @Get()
  @ApiOperation({ summary: '我的班级列表' })
  list(@CurrentUser() principal: AuthPrincipal) {
    return this.content.counselorClasses(principal);
  }

  @Post()
  @ApiOperation({ summary: '创建班级' })
  create(@Body() dto: CreateClassDto, @CurrentUser() principal: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.content.createClass(dto, principal, meta);
  }

  @Put(':classId')
  @ApiOperation({ summary: '更新班级' })
  update(
    @Param('classId') classId: string,
    @Body() dto: UpdateClassDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.content.updateClass(classId, dto, principal, meta);
  }

  @Post(':classId/publish')
  @ApiOperation({ summary: '发布班级' })
  publish(@Param('classId') classId: string, @CurrentUser() principal: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.content.publishClass(classId, principal, meta);
  }

  @Post(':classId/close')
  @ApiOperation({ summary: '结班' })
  close(@Param('classId') classId: string, @CurrentUser() principal: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.content.closeClass(classId, principal, meta);
  }
}

@ApiTags('咨询师端 · 内容创作（C5/Z7）')
@ApiBearerAuth()
@Controller('z/contents')
export class ContentCounselorController {
  constructor(private readonly content: ContentService) {}

  @Get()
  @ApiOperation({ summary: '我的内容列表' })
  list(@CurrentUser() principal: AuthPrincipal, @Query() query: ListContentsQueryDto) {
    return this.content.counselorContents(principal, query);
  }

  @Get(':contentId')
  @ApiOperation({ summary: '内容详情（编辑用）' })
  detail(@Param('contentId') contentId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.content.counselorContentDetail(contentId, principal);
  }

  @Post()
  @ApiOperation({ summary: '创建内容草稿' })
  create(@Body() dto: CreateContentDto, @CurrentUser() principal: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.content.createContent(dto, principal, meta);
  }

  @Put(':contentId')
  @ApiOperation({ summary: '更新内容（已通过内容修改后需重新审核）' })
  update(
    @Param('contentId') contentId: string,
    @Body() dto: UpdateContentDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.content.updateContent(contentId, dto, principal, meta);
  }

  @Post(':contentId/submit')
  @ApiOperation({ summary: '提交审核（合规词拦截）' })
  submit(@Param('contentId') contentId: string, @CurrentUser() principal: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.content.submitContent(contentId, principal, meta);
  }
}

@ApiTags('运营系统 · 内容审核台（O2）')
@ApiBearerAuth()
@Controller('o/contents')
export class ContentAdminController {
  constructor(private readonly content: ContentService) {}

  @Get()
  @RequirePermissions('content:review')
  @ApiOperation({ summary: '内容列表（审核台）' })
  list(@Query() query: ListContentsQueryDto) {
    return this.content.adminList(query);
  }

  @Get(':contentId')
  @RequirePermissions('content:review')
  @ApiOperation({ summary: '内容详情（全文 + 命中词）' })
  detail(@Param('contentId') contentId: string) {
    return this.content.adminDetail(contentId);
  }

  @Post(':contentId/approve')
  @RequirePermissions('content:review')
  @ApiOperation({ summary: '审核通过' })
  approve(
    @Param('contentId') contentId: string,
    @Body() dto: ApproveContentDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.content.approve(contentId, dto, operator, meta);
  }

  @Post(':contentId/reject')
  @RequirePermissions('content:review')
  @ApiOperation({ summary: '审核驳回' })
  reject(
    @Param('contentId') contentId: string,
    @Body() dto: RejectContentDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.content.reject(contentId, dto, operator, meta);
  }

  @Post(':contentId/publish')
  @RequirePermissions('content:manage')
  @ApiOperation({ summary: '发布内容' })
  publish(@Param('contentId') contentId: string, @CurrentUser() operator: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.content.publish(contentId, operator, meta);
  }

  @Post(':contentId/offline')
  @RequirePermissions('content:manage')
  @ApiOperation({ summary: '下架内容' })
  offline(@Param('contentId') contentId: string, @CurrentUser() operator: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.content.offline(contentId, operator, meta);
  }
}
