import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  CreateAccountDto,
  CreateKeywordDto,
  CreateNoteDto,
  CreateScriptDto,
  CreateTopicDto,
  GenerateNoteDto,
  ListAccountsQueryDto,
  ListKeywordsQueryDto,
  ListNotesQueryDto,
  ListScriptsQueryDto,
  ListTopicsQueryDto,
  NoteMetricsDto,
  PublishNoteDto,
  ReviewNoteDto,
  UpdateAccountDto,
  UpdateKeywordDto,
  UpdateNoteDto,
  UpdateScriptDto,
  UpdateTopicDto,
} from './xhs.dto';
import { XhsService } from './xhs.service';

@ApiTags('运营系统 · 小红书引流（X1-X5）')
@ApiBearerAuth()
@Controller('o/xhs')
export class XhsAdminController {
  constructor(private readonly xhs: XhsService) {}

  @Get('overview')
  @RequirePermissions('xhs:view')
  @ApiOperation({ summary: '小红书运营概览（关键词/选题/笔记/账号/话术）' })
  overview() {
    return this.xhs.overview();
  }

  // ---------------- X1 关键词 ----------------

  @Get('keywords')
  @RequirePermissions('xhs:view')
  @ApiOperation({ summary: '关键词列表' })
  listKeywords(@Query() query: ListKeywordsQueryDto) {
    return this.xhs.listKeywords(query);
  }

  @Post('keywords')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '新增关键词' })
  createKeyword(
    @Body() dto: CreateKeywordDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.xhs.createKeyword(dto, operator, meta);
  }

  @Put('keywords/:keywordId')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '更新关键词' })
  updateKeyword(
    @Param('keywordId') keywordId: string,
    @Body() dto: UpdateKeywordDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.xhs.updateKeyword(keywordId, dto, operator, meta);
  }

  @Delete('keywords/:keywordId')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '归档关键词' })
  deleteKeyword(
    @Param('keywordId') keywordId: string,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.xhs.deleteKeyword(keywordId, operator, meta);
  }

  // ---------------- X1 选题与 AI 生成 ----------------

  @Get('topics')
  @RequirePermissions('xhs:view')
  @ApiOperation({ summary: '选题列表' })
  listTopics(@Query() query: ListTopicsQueryDto) {
    return this.xhs.listTopics(query);
  }

  @Post('topics')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '新增选题' })
  createTopic(@Body() dto: CreateTopicDto, @CurrentUser() operator: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.xhs.createTopic(dto, operator, meta);
  }

  @Put('topics/:topicId')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '更新选题' })
  updateTopic(
    @Param('topicId') topicId: string,
    @Body() dto: UpdateTopicDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.xhs.updateTopic(topicId, dto, operator, meta);
  }

  @Post('topics/:topicId/generate-note')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: 'AI 生成笔记草稿（含合规扫描）' })
  generateNote(
    @Param('topicId') topicId: string,
    @Body() dto: GenerateNoteDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.xhs.generateNote(topicId, dto, operator, meta);
  }

  // ---------------- X2/X5 笔记 ----------------

  @Get('notes')
  @RequirePermissions('xhs:view')
  @ApiOperation({ summary: '笔记列表' })
  listNotes(@Query() query: ListNotesQueryDto) {
    return this.xhs.listNotes(query);
  }

  @Post('notes')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '新建笔记' })
  createNote(@Body() dto: CreateNoteDto, @CurrentUser() operator: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.xhs.createNote(dto, operator, meta);
  }

  @Put('notes/:noteId')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '编辑笔记（仅草稿/已驳回）' })
  updateNote(
    @Param('noteId') noteId: string,
    @Body() dto: UpdateNoteDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.xhs.updateNote(noteId, dto, operator, meta);
  }

  @Post('notes/:noteId/submit')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '提交笔记审核（诊断/疗效承诺拦截）' })
  submitNote(@Param('noteId') noteId: string, @CurrentUser() operator: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.xhs.submitNote(noteId, operator, meta);
  }

  @Post('notes/:noteId/review')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '笔记审核（通过前二次合规复检）' })
  reviewNote(
    @Param('noteId') noteId: string,
    @Body() dto: ReviewNoteDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.xhs.reviewNote(noteId, dto, operator, meta);
  }

  @Post('notes/:noteId/publish')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '发布笔记并自动生成渠道码（日更上限校验）' })
  publishNote(
    @Param('noteId') noteId: string,
    @Body() dto: PublishNoteDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.xhs.publishNote(noteId, dto, operator, meta);
  }

  @Post('notes/:noteId/metrics')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '回填笔记数据（X5）' })
  saveMetrics(
    @Param('noteId') noteId: string,
    @Body() dto: NoteMetricsDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.xhs.saveMetrics(noteId, dto, operator, meta);
  }

  // ---------------- X3 账号矩阵 ----------------

  @Get('accounts')
  @RequirePermissions('xhs:view')
  @ApiOperation({ summary: '账号矩阵列表' })
  listAccounts(@Query() query: ListAccountsQueryDto) {
    return this.xhs.listAccounts(query);
  }

  @Post('accounts')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '新增账号' })
  createAccount(@Body() dto: CreateAccountDto, @CurrentUser() operator: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.xhs.createAccount(dto, operator, meta);
  }

  @Put('accounts/:accountId')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '更新账号（健康度/日更上限）' })
  updateAccount(
    @Param('accountId') accountId: string,
    @Body() dto: UpdateAccountDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.xhs.updateAccount(accountId, dto, operator, meta);
  }

  // ---------------- X4 话术库 ----------------

  @Get('scripts')
  @RequirePermissions('xhs:view')
  @ApiOperation({ summary: '话术库列表（按转化率排序）' })
  listScripts(@Query() query: ListScriptsQueryDto) {
    return this.xhs.listScripts(query);
  }

  @Post('scripts')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '新增话术（合规校验）' })
  createScript(@Body() dto: CreateScriptDto, @CurrentUser() operator: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.xhs.createScript(dto, operator, meta);
  }

  @Put('scripts/:scriptId')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '更新话术' })
  updateScript(
    @Param('scriptId') scriptId: string,
    @Body() dto: UpdateScriptDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.xhs.updateScript(scriptId, dto, operator, meta);
  }

  @Delete('scripts/:scriptId')
  @RequirePermissions('xhs:manage')
  @ApiOperation({ summary: '归档话术' })
  deleteScript(@Param('scriptId') scriptId: string, @CurrentUser() operator: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.xhs.deleteScript(scriptId, operator, meta);
  }
}
