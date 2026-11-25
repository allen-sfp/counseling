import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { ComplianceService } from '../../common/compliance/compliance.service';
import { CryptoService } from '../../common/security/crypto.service';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { normalizePage, pageResult, PageResult } from '../../common/utils/page.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  BizAssessment,
  BizAssessmentAssignment,
  BizReport,
  BizScale,
  BizScaleQuestion,
} from '../../database/entities/business-assessment.entities';
import { BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizAttribution } from '../../database/entities/business-growth.entities';
import { AuditService } from '../audit/audit.service';
import { GrowthService } from '../growth/growth.service';
import { CounselorResolver } from '../shared/counselor-resolver.service';
import { NotificationService } from '../shared/notification.service';
import { TimelineService } from '../shared/timeline.service';
import {
  AssignAssessmentDto,
  InterpretReportDto,
  ListAssessmentsQueryDto,
  ListScalesQueryDto,
  SaveDraftDto,
  StartAssessmentDto,
  SubmitAssessmentDto,
  UpsertScaleDto,
} from './assessment.dto';

const CRISIS_MESSAGE =
  '如果你此刻有伤害自己的念头，请立即联系专业援助：全国心理援助热线 12356，或拨打 110 / 120 寻求紧急帮助。你并不孤单。';

export interface ReportView {
  reportId: string;
  assessmentId: string;
  scaleName: string | null;
  summary: string;
  bands: { label: string; score: number }[] | null;
  riskLevel: 'none' | 'low' | 'high';
  unlocked: boolean;
  suggestions: string | null;
  suggestionsPreview: string | null;
  interpretation: string | null;
  interpretedAt: Date | null;
  shareToken: string | null;
  createdAt: Date;
}

/**
 * 量表与测评（C1 / Z3 / P1）：
 * - 草稿 7 天有效，过期由定时任务置为 interrupted；
 * - 计分规则服务端唯一事实来源，C 端题目不返回分值；
 * - 高风险题命中立即中断，给出危机干预指引并通知咨询师；
 * - 付费报告仅解锁后展示全部建议（P1），咨询师可回写解读。
 */
@Injectable()
export class AssessmentService {
  private readonly logger = new Logger(AssessmentService.name);

  constructor(
    @InjectRepository(BizScale) private readonly scales: Repository<BizScale>,
    @InjectRepository(BizScaleQuestion) private readonly questions: Repository<BizScaleQuestion>,
    @InjectRepository(BizAssessment) private readonly assessments: Repository<BizAssessment>,
    @InjectRepository(BizAssessmentAssignment) private readonly assignments: Repository<BizAssessmentAssignment>,
    @InjectRepository(BizReport) private readonly reports: Repository<BizReport>,
    @InjectRepository(BizAttribution) private readonly attributions: Repository<BizAttribution>,
    @InjectRepository(BizCounselor) private readonly counselors: Repository<BizCounselor>,
    private readonly growth: GrowthService,
    private readonly counselorResolver: CounselorResolver,
    private readonly notifications: NotificationService,
    private readonly timeline: TimelineService,
    private readonly compliance: ComplianceService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
  ) {}

  // ---------------- C 端量表库 ----------------

  async listScales(query: ListScalesQueryDto): Promise<PageResult<BizScale>> {
    const qb = this.scales
      .createQueryBuilder('s')
      .where('s.status = :status', { status: 'published' });
    if (query.category) {
      qb.andWhere('s.category = :category', { category: query.category });
    }
    if (query.isPaid === '1' || query.isPaid === '0') {
      qb.andWhere('s.isPaid = :isPaid', { isPaid: query.isPaid === '1' });
    }
    const [items, total] = await qb.orderBy('s.sort', 'ASC').addOrderBy('s.createdAt', 'ASC').getManyAndCount();
    return pageResult(items, total, 1, items.length || 1);
  }

  /** 量表详情：C 端不返回选项分值，避免绕过计分 */
  async getScale(scaleId: string): Promise<{
    scale: BizScale;
    questions: { questionId: string; seq: number; title: string; type: string; options: { label: string; value: string }[]; required: boolean }[];
  }> {
    const scale = await this.findScale(scaleId);
    if (scale.status !== 'published') {
      throw new BusinessException(ErrorCode.SCALE_NOT_FOUND, '量表未上架', 404);
    }
    const rows = await this.questions.find({ where: { scaleId }, order: { seq: 'ASC' } });
    return {
      scale,
      questions: rows.map((row) => ({
        questionId: row.questionId,
        seq: row.seq,
        title: row.title,
        type: row.type,
        options: row.options.map((opt) => ({ label: opt.label, value: opt.value })),
        required: row.required,
      })),
    };
  }

  // ---------------- 测评作答 ----------------

  async start(principal: AuthPrincipal, dto: StartAssessmentDto): Promise<BizAssessment> {
    const scale = await this.findScale(dto.scaleId);
    if (scale.status !== 'published') {
      throw new BusinessException(ErrorCode.SCALE_NOT_FOUND, '量表未上架', 404);
    }
    const existing = await this.assessments.findOne({
      where: { userId: principal.sub, scaleId: dto.scaleId, status: 'draft' },
      order: { createdAt: 'DESC' },
    });
    if (existing && existing.draftExpireAt && existing.draftExpireAt.getTime() > Date.now()) {
      return existing;
    }
    const attribution = await this.attributions.findOne({ where: { userId: principal.sub } });
    const assessment = await this.assessments.save(
      this.assessments.create({
        assessmentId: generateId(IdPrefix.assessment),
        scaleId: scale.scaleId,
        userId: principal.sub,
        tenantId: principal.tid ?? '',
        channelId: attribution?.channelId ?? null,
        status: 'draft',
        answers: {},
        riskFlag: 'none',
        draftExpireAt: new Date(Date.now() + 7 * 24 * 3600_000),
      }),
    );
    return assessment;
  }

  /** 通过咨询师发放链接进入：绑定咨询师与来访者档案（Z3） */
  async openAssignment(
    token: string,
    principal: AuthPrincipal,
  ): Promise<{ assessmentId: string; scaleId: string; scaleName: string }> {
    const assignment = await this.assignments.findOne({ where: { token } });
    if (!assignment) {
      throw new BusinessException(ErrorCode.ASSIGNMENT_NOT_FOUND, '测评链接不存在', 404);
    }
    if (assignment.expiresAt && assignment.expiresAt.getTime() < Date.now()) {
      if (assignment.status !== 'expired') {
        assignment.status = 'expired';
        await this.assignments.save(assignment);
      }
      throw new BusinessException(ErrorCode.ASSESSMENT_EXPIRED, '测评链接已过期，请联系咨询师重新发放', 410);
    }
    const scale = await this.findScale(assignment.scaleId);
    let assessment = await this.assessments.findOne({
      where: { userId: principal.sub, scaleId: scale.scaleId, status: 'draft', counselorId: assignment.counselorId },
      order: { createdAt: 'DESC' },
    });
    if (!assessment) {
      assessment = await this.assessments.save(
        this.assessments.create({
          assessmentId: generateId(IdPrefix.assessment),
          scaleId: scale.scaleId,
          userId: principal.sub,
          profileId: assignment.profileId,
          counselorId: assignment.counselorId,
          tenantId: assignment.tenantId,
          status: 'draft',
          answers: {},
          riskFlag: 'none',
          draftExpireAt: new Date(Date.now() + 7 * 24 * 3600_000),
        }),
      );
    }
    assignment.assessmentId = assessment.assessmentId;
    if (assignment.status === 'pending') {
      assignment.status = 'viewed';
      assignment.viewedAt = new Date();
    }
    await this.assignments.save(assignment);
    return { assessmentId: assessment.assessmentId, scaleId: scale.scaleId, scaleName: scale.name };
  }

  async saveDraft(assessmentId: string, principal: AuthPrincipal, dto: SaveDraftDto): Promise<BizAssessment> {
    const assessment = await this.ownAssessment(assessmentId, principal);
    if (assessment.status !== 'draft') {
      throw new BusinessException(ErrorCode.ASSESSMENT_STATUS_INVALID, '该测评已提交，不可修改', 409);
    }
    this.assertDraftAlive(assessment);
    assessment.answers = this.normalizeAnswers(dto.answers);
    if (dto.durationSec !== undefined) {
      assessment.durationSec = dto.durationSec;
    }
    return this.assessments.save(assessment);
  }

  /** 提交并计分：高风险题命中则中断（G-22），否则生成报告 */
  async submit(
    assessmentId: string,
    principal: AuthPrincipal,
    dto: SubmitAssessmentDto,
  ): Promise<{ assessment: BizAssessment; reportId: string | null; interrupted: boolean }> {
    const assessment = await this.ownAssessment(assessmentId, principal);
    if (assessment.status !== 'draft') {
      throw new BusinessException(ErrorCode.ASSESSMENT_STATUS_INVALID, '该测评已提交', 409);
    }
    this.assertDraftAlive(assessment);
    const scale = await this.findScale(assessment.scaleId);
    const questions = await this.questions.find({ where: { scaleId: scale.scaleId }, order: { seq: 'ASC' } });
    const answers = this.normalizeAnswers(dto.answers);
    for (const question of questions) {
      if (question.required && (answers[question.questionId] === undefined || answers[question.questionId] === '')) {
        throw new BusinessException(ErrorCode.PARAM_MISSING, `第 ${question.seq} 题未作答`, 400, {
          questionId: question.questionId,
          seq: question.seq,
        });
      }
    }
    assessment.answers = answers;
    assessment.submittedAt = new Date();
    if (dto.durationSec !== undefined) {
      assessment.durationSec = dto.durationSec;
    } else {
      assessment.durationSec = Math.max(1, Math.round((Date.now() - assessment.createdAt.getTime()) / 1000));
    }

    const rule = scale.scoringRule ?? {};
    const riskSeqs = new Set(rule.riskQuestionSeqs ?? []);
    const scored = this.score(questions, answers);
    const riskHits = questions
      .filter((question) => riskSeqs.has(question.seq) && (scored.perQuestion[question.questionId] ?? 0) > 0)
      .map((question) => question.title);

    if (riskHits.length > 0) {
      assessment.status = 'interrupted';
      assessment.riskFlag = 'high';
      assessment.riskHitWord = riskHits[0].slice(0, 120);
      assessment.score = scored.total;
      assessment.dimensions = scored.dimensions;
      await this.assessments.save(assessment);
      const report = await this.createReport(scale, assessment, { label: '高风险提示', suggestion: CRISIS_MESSAGE, score: scored.total }, 'high');
      await this.notifyRisk(scale, assessment);
      await this.audit.record({
        actor: principal.sub,
        action: 'assessment.interrupted',
        result: 'success',
        tenantId: principal.tid,
        target: assessment.assessmentId,
        after: { riskFlag: 'high', scaleCode: scale.code },
      });
      return { assessment, reportId: report.reportId, interrupted: true };
    }

    const band = this.pickBand(rule.bands, scored.total);
    assessment.status = 'scored';
    assessment.riskFlag = 'none';
    assessment.score = scored.total;
    assessment.dimensions = scored.dimensions;
    assessment.band = band?.label ?? null;
    await this.assessments.save(assessment);

    const report = await this.createReport(scale, assessment, band, 'none');
    await this.growth.linkAssessment(principal.sub, assessment.assessmentId).catch((error: Error) => {
      this.logger.warn(`测评归因回写失败：${error.message}`);
    });
    if (assessment.profileId && assessment.counselorId) {
      await this.timeline.add({
        profileId: assessment.profileId,
        tenantId: assessment.tenantId,
        counselorId: assessment.counselorId,
        type: 'assessment',
        title: `${scale.name}：${band?.label ?? '已完成'}`,
        content: `总分 ${scored.total}`,
        refType: 'report',
        refId: report.reportId,
        occurredAt: assessment.submittedAt,
      });
    }
    await this.audit.record({
      actor: principal.sub,
      action: 'assessment.submitted',
      result: 'success',
      tenantId: principal.tid,
      target: assessment.assessmentId,
      after: { score: scored.total, band: band?.label ?? null },
    });
    return { assessment, reportId: report.reportId, interrupted: false };
  }

  async myAssessments(principal: AuthPrincipal): Promise<BizAssessment[]> {
    return this.assessments.find({
      where: { userId: principal.sub },
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  async myReports(principal: AuthPrincipal): Promise<ReportView[]> {
    const rows = await this.reports.find({
      where: { userId: principal.sub },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    const views: ReportView[] = [];
    for (const row of rows) {
      views.push(await this.buildReportView(row, { forCounselor: false }));
    }
    return views;
  }

  async reportDetail(reportId: string, principal: AuthPrincipal): Promise<ReportView> {
    const report = await this.reports.findOne({ where: { reportId } });
    if (!report) {
      throw new BusinessException(ErrorCode.REPORT_NOT_FOUND, '报告不存在', 404);
    }
    if (report.userId === principal.sub) {
      return this.buildReportView(report, { forCounselor: false });
    }
    const counselor = await this.counselorResolver.findByUserId(principal.sub);
    if (counselor) {
      const assessment = await this.assessments.findOne({ where: { assessmentId: report.assessmentId } });
      if (assessment?.counselorId === counselor.counselorId) {
        return this.buildReportView(report, { forCounselor: true });
      }
    }
    throw new BusinessException(ErrorCode.PROFILE_ACCESS_DENIED, '无权查看该报告', 403);
  }

  /** 报告全文与咨询师解读均需解锁：C 端付费报告锁定时仅给出前 50% 预览（P1） */
  private async buildReportView(report: BizReport, options: { forCounselor: boolean }): Promise<ReportView> {
    const full = await this.reports
      .createQueryBuilder('r')
      .addSelect('r.suggestionsEnc')
      .addSelect('r.interpretationEnc')
      .where('r.reportId = :reportId', { reportId: report.reportId })
      .getOne();
    const suggestions = full?.suggestionsEnc ? this.crypto.decrypt(full.suggestionsEnc) : null;
    const interpretation = full?.interpretationEnc ? this.crypto.decrypt(full.interpretationEnc) : null;
    const unlocked = options.forCounselor || Boolean(report.unlocked);
    const assessment = await this.assessments.findOne({ where: { assessmentId: report.assessmentId } });
    const scale = assessment ? await this.scales.findOne({ where: { scaleId: assessment.scaleId } }) : null;
    return {
      reportId: report.reportId,
      assessmentId: report.assessmentId,
      scaleName: scale?.name ?? null,
      summary: report.summary,
      bands: report.bands,
      riskLevel: report.riskLevel,
      unlocked,
      suggestions: unlocked ? suggestions : null,
      suggestionsPreview: unlocked ? null : suggestions ? `${suggestions.slice(0, Math.max(1, Math.floor(suggestions.length / 2)))}……` : null,
      interpretation: unlocked ? interpretation : null,
      interpretedAt: report.interpretedAt,
      shareToken: report.shareToken,
      createdAt: report.createdAt,
    };
  }

  async createShare(reportId: string, principal: AuthPrincipal): Promise<{ token: string }> {
    const report = await this.reports.findOne({ where: { reportId, userId: principal.sub } });
    if (!report) {
      throw new BusinessException(ErrorCode.REPORT_NOT_FOUND, '报告不存在', 404);
    }
    if (!report.shareToken) {
      report.shareToken = generateId('', 24);
      await this.reports.save(report);
    }
    return { token: report.shareToken };
  }

  /** 分享页（公开）：只展示摘要与分档，不泄露完整建议与解读 */
  async sharedReport(token: string): Promise<{
    summary: string;
    bands: { label: string; score: number }[] | null;
    riskLevel: string;
    createdAt: Date;
  }> {
    const report = await this.reports.findOne({ where: { shareToken: token } });
    if (!report) {
      throw new BusinessException(ErrorCode.REPORT_NOT_FOUND, '分享链接已失效', 404);
    }
    await this.reports.increment({ reportId: report.reportId }, 'viewCount', 1);
    return {
      summary: report.summary,
      bands: report.bands,
      riskLevel: report.riskLevel,
      createdAt: report.createdAt,
    };
  }

  /** 订单履约解锁付费报告（P1/C3） */
  async unlockReport(userId: string, reportId: string): Promise<void> {
    const report = await this.reports.findOne({ where: { reportId, userId } });
    if (!report) {
      return;
    }
    if (!report.unlocked) {
      report.unlocked = true;
      await this.reports.save(report);
    }
    await this.assessments.update({ assessmentId: report.assessmentId }, { unlocked: true });
  }

  /** 按量表解锁最近一份报告（购买量表 SKU 但未指定报告时） */
  async unlockLatestReport(userId: string, scaleId: string | null): Promise<void> {
    const qb = this.reports
      .createQueryBuilder('r')
      .innerJoin(BizAssessment, 'a', 'a.assessmentId = r.assessmentId')
      .where('r.userId = :userId', { userId })
      .orderBy('r.createdAt', 'DESC')
      .take(1);
    if (scaleId) {
      qb.andWhere('a.scaleId = :scaleId', { scaleId });
    }
    const latest = await qb.getOne();
    if (latest) {
      await this.unlockReport(userId, latest.reportId);
    }
  }

  // ---------------- 咨询师端（Z3） ----------------

  async assign(
    principal: AuthPrincipal,
    dto: AssignAssessmentDto,
    meta?: RequestMeta,
  ): Promise<{
    assignmentId: string;
    token: string;
    expiresAt: Date | null;
    link: string;
  }> {
    const counselor = await this.counselorResolver.require(principal);
    const scale = await this.findScale(dto.scaleId);
    if (scale.status !== 'published') {
      throw new BusinessException(ErrorCode.SCALE_NOT_FOUND, '量表未上架', 404);
    }
    const expiresAt = new Date(Date.now() + (dto.expiresInDays ?? 7) * 24 * 3600_000);
    const assignment = await this.assignments.save(
      this.assignments.create({
        assignmentId: generateId(IdPrefix.assignment),
        scaleId: scale.scaleId,
        counselorId: counselor.counselorId,
        tenantId: counselor.tenantId,
        profileId: dto.profileId ?? null,
        token: generateId('', 24),
        status: 'pending',
        expiresAt,
      }),
    );
    await this.audit.record({
      actor: principal.sub,
      action: 'assessment.assigned',
      result: 'success',
      tenantId: counselor.tenantId,
      target: assignment.assignmentId,
      after: { scaleId: scale.scaleId, profileId: dto.profileId ?? null },
      ...(meta ?? {}),
    });
    return {
      assignmentId: assignment.assignmentId,
      token: assignment.token,
      expiresAt: assignment.expiresAt,
      link: `/pages/assessment/index?token=${assignment.token}`,
    };
  }

  async listAssignments(principal: AuthPrincipal): Promise<
    { assignmentId: string; scaleName: string; profileId: string | null; status: string; token: string; expiresAt: Date | null; createdAt: Date }[]
  > {
    const counselor = await this.counselorResolver.require(principal);
    const rows = await this.assignments.find({
      where: { counselorId: counselor.counselorId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
    if (rows.length === 0) {
      return [];
    }
    const scales = await this.scales.find({ where: { scaleId: In(rows.map((row) => row.scaleId)) } });
    const scaleNames = new Map(scales.map((scale) => [scale.scaleId, scale.name]));
    return rows.map((row) => ({
      assignmentId: row.assignmentId,
      scaleName: scaleNames.get(row.scaleId) ?? row.scaleId,
      profileId: row.profileId,
      status: row.status,
      token: row.token,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
    }));
  }

  async counselorAssessments(principal: AuthPrincipal, query: ListAssessmentsQueryDto): Promise<PageResult<BizAssessment>> {
    const counselor = await this.counselorResolver.require(principal);
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.assessments.createQueryBuilder('a').where('a.counselorId = :counselorId', {
      counselorId: counselor.counselorId,
    });
    if (query.status) {
      qb.andWhere('a.status = :status', { status: query.status });
    }
    if (query.scaleId) {
      qb.andWhere('a.scaleId = :scaleId', { scaleId: query.scaleId });
    }
    if (query.profileId) {
      qb.andWhere('a.profileId = :profileId', { profileId: query.profileId });
    }
    const [items, total] = await qb
      .orderBy('a.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async counselorReports(principal: AuthPrincipal): Promise<ReportView[]> {
    const counselor = await this.counselorResolver.require(principal);
    const rows = await this.reports
      .createQueryBuilder('r')
      .innerJoin(BizAssessment, 'a', 'a.assessmentId = r.assessmentId')
      .where('a.counselorId = :counselorId', { counselorId: counselor.counselorId })
      .orderBy('r.createdAt', 'DESC')
      .take(100)
      .getMany();
    const views: ReportView[] = [];
    for (const row of rows) {
      views.push(await this.buildReportView(row, { forCounselor: true }));
    }
    return views;
  }

  async interpret(
    reportId: string,
    dto: InterpretReportDto,
    principal: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizReport> {
    const counselor = await this.counselorResolver.require(principal);
    const report = await this.reports.findOne({ where: { reportId } });
    if (!report) {
      throw new BusinessException(ErrorCode.REPORT_NOT_FOUND, '报告不存在', 404);
    }
    const assessment = await this.assessments.findOne({ where: { assessmentId: report.assessmentId } });
    if (!assessment || assessment.counselorId !== counselor.counselorId) {
      throw new BusinessException(ErrorCode.PROFILE_ACCESS_DENIED, '仅可解读自己发放的测评报告', 403);
    }
    const scan = this.compliance.assertContentSafe(dto.interpretation, '报告解读');
    report.interpretationEnc = this.crypto.encrypt(dto.interpretation);
    report.interpretedBy = counselor.counselorId;
    report.interpretedAt = new Date();
    if (scan.riskLevel === 'high') {
      report.riskLevel = 'high';
    }
    await this.reports.save(report);
    await this.notifications.push({
      userId: report.userId,
      tenantId: assessment.tenantId,
      type: 'report_interpreted',
      title: '咨询师已解读你的测评报告',
      content: '查看完整解读请进入「我的报告」',
      refType: 'report',
      refId: report.reportId,
    });
    await this.audit.record({
      actor: principal.sub,
      action: 'report.interpreted',
      result: 'success',
      tenantId: counselor.tenantId,
      target: reportId,
      ...meta,
    });
    return report;
  }

  // ---------------- 运营端量表管理 ----------------

  async adminListScales(): Promise<PageResult<BizScale> & { questionCounts: Record<string, number> }> {
    const items = await this.scales.find({ order: { sort: 'ASC', createdAt: 'DESC' } });
    const questionCounts: Record<string, number> = {};
    for (const item of items) {
      questionCounts[item.scaleId] = await this.questions.count({ where: { scaleId: item.scaleId } });
    }
    return { items, total: items.length, page: 1, pageSize: items.length || 1, questionCounts };
  }

  async adminScale(scaleId: string): Promise<BizScale> {
    return this.findScale(scaleId);
  }

  async upsertScale(dto: UpsertScaleDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizScale> {
    let scale = await this.scales.findOne({ where: { code: dto.code } });
    if (!scale) {
      scale = this.scales.create({
        scaleId: generateId(IdPrefix.scale),
        code: dto.code,
        name: dto.name,
        status: 'draft',
      });
    }
    scale.name = dto.name;
    scale.category = dto.category ?? scale.category;
    scale.description = dto.description ?? scale.description;
    scale.durationMin = dto.durationMin ?? scale.durationMin;
    scale.priceCent = dto.priceCent ?? (dto.isPaid === false ? 0 : scale.priceCent);
    if (dto.isPaid !== undefined) {
      scale.isPaid = dto.isPaid;
    } else if (dto.priceCent !== undefined) {
      scale.isPaid = dto.priceCent > 0;
    }
    scale.scoringRule = dto.scoringRule ?? scale.scoringRule;
    if (dto.questions) {
      this.assertScoringRule(scale, dto.questions, dto.scoringRule ?? scale.scoringRule);
      await this.questions.delete({ scaleId: scale.scaleId });
      const rows = dto.questions.map((question) =>
        this.questions.create({
          questionId: generateId(IdPrefix.question),
          scaleId: scale!.scaleId,
          seq: question.seq,
          title: question.title,
          type: question.type ?? 'single',
          options: question.options,
          dimension: question.dimension ?? null,
          reverse: question.reverse ?? false,
          required: question.required ?? true,
        }),
      );
      await this.questions.save(rows);
      scale.questionCount = rows.length;
    }
    const saved = await this.scales.save(scale);
    await this.audit.record({
      actor: operator.sub,
      action: 'scale.upserted',
      result: 'success',
      tenantId: operator.tid,
      target: saved.scaleId,
      after: { code: saved.code, questionCount: saved.questionCount },
      ...meta,
    });
    return saved;
  }

  async setScaleStatus(scaleId: string, status: 'draft' | 'published' | 'offline', meta: RequestMeta, operator: AuthPrincipal): Promise<BizScale> {
    const scale = await this.findScale(scaleId);
    if (status === 'published' && scale.questionCount === 0) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '量表还没有题目，无法上架', 409);
    }
    scale.status = status;
    await this.scales.save(scale);
    await this.audit.record({
      actor: operator.sub,
      action: 'scale.status_changed',
      result: 'success',
      tenantId: operator.tid,
      target: scaleId,
      after: { status },
      ...meta,
    });
    return scale;
  }

  // ---------------- 内部 ----------------

  private async findScale(scaleId: string): Promise<BizScale> {
    const scale = await this.scales.findOne({ where: { scaleId } });
    if (!scale) {
      throw new BusinessException(ErrorCode.SCALE_NOT_FOUND, '量表不存在', 404);
    }
    return scale;
  }

  private async ownAssessment(assessmentId: string, principal: AuthPrincipal): Promise<BizAssessment> {
    const assessment = await this.assessments.findOne({ where: { assessmentId } });
    if (!assessment) {
      throw new BusinessException(ErrorCode.ASSESSMENT_NOT_FOUND, '测评不存在', 404);
    }
    if (assessment.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.PROFILE_ACCESS_DENIED, '无权操作该测评', 403);
    }
    return assessment;
  }

  private assertDraftAlive(assessment: BizAssessment): void {
    if (assessment.draftExpireAt && assessment.draftExpireAt.getTime() < Date.now()) {
      assessment.status = 'interrupted';
      throw new BusinessException(ErrorCode.ASSESSMENT_EXPIRED, '草稿已超过 7 天，请重新开始测评', 410);
    }
  }

  private normalizeAnswers(input: Record<string, string | string[]>): Record<string, string | string[]> {
    const out: Record<string, string | string[]> = {};
    for (const [key, value] of Object.entries(input ?? {})) {
      if (typeof value === 'string') {
        out[key] = value.slice(0, 64);
      } else if (Array.isArray(value)) {
        out[key] = value.slice(0, 10).map((item) => String(item).slice(0, 64));
      }
    }
    return out;
  }

  private score(
    questions: BizScaleQuestion[],
    answers: Record<string, string | string[]>,
  ): { total: number; dimensions: Record<string, number>; perQuestion: Record<string, number> } {
    let total = 0;
    const dimensions: Record<string, number> = {};
    const perQuestion: Record<string, number> = {};
    for (const question of questions) {
      const picked = answers[question.questionId];
      const values = picked === undefined ? [] : Array.isArray(picked) ? picked : [picked];
      const maxScore = question.options.reduce((max, opt) => Math.max(max, opt.score), 0);
      let sum = 0;
      for (const value of values) {
        const option = question.options.find((item) => item.value === value);
        if (!option) {
          continue;
        }
        sum += question.reverse ? maxScore - option.score : option.score;
      }
      perQuestion[question.questionId] = sum;
      total += sum;
      if (question.dimension) {
        dimensions[question.dimension] = (dimensions[question.dimension] ?? 0) + sum;
      }
    }
    return { total, dimensions, perQuestion };
  }

  private pickBand(
    bands: { min: number; max: number; label: string; suggestion: string }[] | undefined,
    score: number,
  ): { min: number; max: number; label: string; suggestion: string } | null {
    if (!bands || bands.length === 0) {
      return null;
    }
    return bands.find((band) => score >= band.min && score <= band.max) ?? bands[bands.length - 1];
  }

  private async createReport(
    scale: BizScale,
    assessment: BizAssessment,
    band: { label: string; suggestion: string; score?: number } | null,
    riskLevel: 'none' | 'low' | 'high',
  ): Promise<BizReport> {
    const summary = `${scale.name}结果：${band?.label ?? '已完成'}（总分 ${assessment.score ?? 0} 分）`;
    const suggestion = band?.suggestion ?? '保持规律作息与适度运动，如情绪持续低落请寻求专业帮助。';
    const disclaimer = '\n\n本测评仅用于自我了解，不作为医学诊断依据。';
    return this.reports.save(
      this.reports.create({
        reportId: generateId(IdPrefix.report),
        assessmentId: assessment.assessmentId,
        userId: assessment.userId,
        summary,
        bands: [{ label: band?.label ?? '已完成', score: assessment.score ?? 0 }],
        suggestionsEnc: this.crypto.encrypt(`${suggestion}${disclaimer}`),
        riskLevel,
        unlocked: !scale.isPaid,
      }),
    );
  }

  private async notifyRisk(scale: BizScale, assessment: BizAssessment): Promise<void> {
    if (!assessment.counselorId) {
      return;
    }
    const counselor = await this.counselors.findOne({ where: { counselorId: assessment.counselorId } });
    if (counselor) {
      await this.notifications.push({
        userId: counselor.userId,
        tenantId: counselor.tenantId,
        type: 'assessment_risk',
        title: '高风险测评提醒',
        content: `${scale.name}命中高风险提示，请尽快联系来访者评估危机等级`,
        refType: 'assessment',
        refId: assessment.assessmentId,
      });
    }
  }

  private assertScoringRule(scale: BizScale, questions: { seq: number }[], rule?: BizScale['scoringRule']): void {
    const seqs = new Set(questions.map((question) => question.seq));
    const riskSeqs = rule?.riskQuestionSeqs ?? [];
    for (const seq of riskSeqs) {
      if (!seqs.has(seq)) {
        throw new BusinessException(ErrorCode.PARAM_INVALID, `高风险题号 ${seq} 不存在于题目列表`, 400);
      }
    }
    if (scale.isPaid && (scale.priceCent ?? 0) <= 0) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '付费量表必须设置价格', 400);
    }
  }
}
