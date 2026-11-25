import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  AssignAssessmentDto,
  InterpretReportDto,
  ListAssessmentsQueryDto,
  ListScalesQueryDto,
  SaveDraftDto,
  ScaleStatusDto,
  StartAssessmentDto,
  SubmitAssessmentDto,
  UpsertScaleDto,
} from './assessment.dto';
import { AssessmentService } from './assessment.service';

@ApiTags('C 端 · 量表库（C1/P1）')
@Controller('c/scales')
export class ScaleCatalogController {
  constructor(private readonly assessment: AssessmentService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: '量表列表（免费/付费）' })
  list(@Query() query: ListScalesQueryDto) {
    return this.assessment.listScales(query);
  }

  @Public()
  @Get(':scaleId')
  @ApiOperation({ summary: '量表详情（不返回分值）' })
  detail(@Param('scaleId') scaleId: string) {
    return this.assessment.getScale(scaleId);
  }
}

@ApiTags('C 端 · 测评作答（C1）')
@ApiBearerAuth()
@Controller('c/assessments')
export class AssessmentController {
  constructor(private readonly assessment: AssessmentService) {}

  @Post()
  @ApiOperation({ summary: '开始测评（7 天草稿，重复开始复用草稿）' })
  start(@Body() dto: StartAssessmentDto, @CurrentUser() principal: AuthPrincipal) {
    return this.assessment.start(principal, dto);
  }

  @Get()
  @ApiOperation({ summary: '我的测评记录' })
  mine(@CurrentUser() principal: AuthPrincipal) {
    return this.assessment.myAssessments(principal);
  }

  @Put(':assessmentId/draft')
  @ApiOperation({ summary: '保存草稿答案' })
  draft(
    @Param('assessmentId') assessmentId: string,
    @Body() dto: SaveDraftDto,
    @CurrentUser() principal: AuthPrincipal,
  ) {
    return this.assessment.saveDraft(assessmentId, principal, dto);
  }

  @Post(':assessmentId/submit')
  @ApiOperation({ summary: '提交测评并即时计分（高风险题命中则中断）' })
  submit(
    @Param('assessmentId') assessmentId: string,
    @Body() dto: SubmitAssessmentDto,
    @CurrentUser() principal: AuthPrincipal,
  ) {
    return this.assessment.submit(assessmentId, principal, dto);
  }

  @Post('assignments/:token')
  @ApiOperation({ summary: '打开咨询师发放的测评链接' })
  open(@Param('token') token: string, @CurrentUser() principal: AuthPrincipal) {
    return this.assessment.openAssignment(token, principal);
  }
}

@ApiTags('C 端 · 测评报告（C1/P1）')
@ApiBearerAuth()
@Controller('c/reports')
export class ReportController {
  constructor(private readonly assessment: AssessmentService) {}

  @Get()
  @ApiOperation({ summary: '我的报告列表（付费报告未解锁仅预览 50%）' })
  list(@CurrentUser() principal: AuthPrincipal) {
    return this.assessment.myReports(principal);
  }

  @Get(':reportId')
  @ApiOperation({ summary: '报告详情' })
  detail(@Param('reportId') reportId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.assessment.reportDetail(reportId, principal);
  }

  @Post(':reportId/share')
  @ApiOperation({ summary: '生成报告分享链接' })
  share(@Param('reportId') reportId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.assessment.createShare(reportId, principal);
  }
}

@ApiTags('底座 · 报告分享（C1）')
@Controller('g/reports')
export class ReportShareController {
  constructor(private readonly assessment: AssessmentService) {}

  @Public()
  @Get('share/:token')
  @ApiOperation({ summary: '公开分享页（仅摘要与分档）' })
  shared(@Param('token') token: string) {
    return this.assessment.sharedReport(token);
  }
}

@ApiTags('咨询师端 · 测评发放与解读（Z3）')
@ApiBearerAuth()
@Controller('z/assessments')
export class CounselorAssessmentController {
  constructor(private readonly assessment: AssessmentService) {}

  @Get()
  @ApiOperation({ summary: '我发放的测评记录' })
  list(@CurrentUser() principal: AuthPrincipal, @Query() query: ListAssessmentsQueryDto) {
    return this.assessment.counselorAssessments(principal, query);
  }

  @Get('assignments')
  @ApiOperation({ summary: '测评发放记录（含专属链接）' })
  assignments(@CurrentUser() principal: AuthPrincipal) {
    return this.assessment.listAssignments(principal);
  }

  @Post('assign')
  @ApiOperation({ summary: '发放测评给来访者' })
  assign(
    @Body() dto: AssignAssessmentDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.assessment.assign(principal, dto, meta);
  }
}

@ApiTags('咨询师端 · 报告解读（Z3）')
@ApiBearerAuth()
@Controller('z/reports')
export class CounselorReportController {
  constructor(private readonly assessment: AssessmentService) {}

  @Get()
  @ApiOperation({ summary: '我的来访者报告列表' })
  list(@CurrentUser() principal: AuthPrincipal) {
    return this.assessment.counselorReports(principal);
  }

  @Post(':reportId/interpret')
  @ApiOperation({ summary: '回写报告解读（加密存储并通知来访者）' })
  interpret(
    @Param('reportId') reportId: string,
    @Body() dto: InterpretReportDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.assessment.interpret(reportId, dto, principal, meta);
  }
}

@ApiTags('运营系统 · 量表管理（P1）')
@Controller('o/scales')
export class ScaleAdminController {
  constructor(private readonly assessment: AssessmentService) {}

  @Get()
  @RequirePermissions('scale:manage')
  @ApiOperation({ summary: '量表列表（含题目数）' })
  list() {
    return this.assessment.adminListScales();
  }

  @Post()
  @RequirePermissions('scale:manage')
  @ApiOperation({ summary: '新建或按编码覆盖量表（题目全量替换）' })
  upsert(
    @Body() dto: UpsertScaleDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.assessment.upsertScale(dto, operator, meta);
  }

  @Put(':scaleId')
  @RequirePermissions('scale:manage')
  @ApiOperation({ summary: '更新量表内容' })
  async update(
    @Param('scaleId') scaleId: string,
    @Body() dto: UpsertScaleDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    const current = await this.assessment.adminScale(scaleId);
    return this.assessment.upsertScale({ ...dto, code: current.code }, operator, meta);
  }

  @Post(':scaleId/status')
  @RequirePermissions('scale:manage')
  @ApiOperation({ summary: '上架/下架量表' })
  status(
    @Param('scaleId') scaleId: string,
    @Body() dto: ScaleStatusDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.assessment.setScaleStatus(scaleId, dto.status, meta, operator);
  }
}
