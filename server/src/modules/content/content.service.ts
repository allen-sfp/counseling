import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ComplianceService } from '../../common/compliance/compliance.service';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { normalizePage, pageResult, PageResult } from '../../common/utils/page.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { BizContent, BizLearningClass, BizLearningProgress } from '../../database/entities/business-content.entities';
import { AuditService } from '../audit/audit.service';
import { CounselorResolver } from '../shared/counselor-resolver.service';
import { NotificationService } from '../shared/notification.service';
import {
  ApproveContentDto,
  CreateClassDto,
  CreateContentDto,
  ListClassesQueryDto,
  ListContentsQueryDto,
  RejectContentDto,
  SaveProgressDto,
  UpdateClassDto,
  UpdateContentDto,
} from './content.dto';

/** 学习完成阈值：进度 ≥ 90% 记为完成 */
export const LEARNING_COMPLETE_PERCENT = 90;

export type ContentSummary = Omit<BizContent, 'body'>;

export interface ClassView extends BizLearningClass {
  contentCount: number;
  completedCount: number;
  percent: number;
}

/**
 * 内容学习与审核（C5/O2）：
 * - 咨询师建班与内容创作，提交时过合规词检测（诊断/疗效承诺拦截）；
 * - 运营审核 → 发布 → C 端学习，进度上报幂等（user+content 唯一）；
 * - 发布内容浏览计数，学习进度单调不回退。
 */
@Injectable()
export class ContentService {
  constructor(
    @InjectRepository(BizLearningClass) private readonly classes: Repository<BizLearningClass>,
    @InjectRepository(BizContent) private readonly contents: Repository<BizContent>,
    @InjectRepository(BizLearningProgress) private readonly progress: Repository<BizLearningProgress>,
    private readonly resolver: CounselorResolver,
    private readonly compliance: ComplianceService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  // ---------------- C 端学习（C5） ----------------

  /** 已发布班级 + 我的学习进度 */
  async publishedClasses(principal: AuthPrincipal): Promise<ClassView[]> {
    const rows = await this.classes.find({
      where: { status: 'published' },
      order: { sort: 'ASC', createdAt: 'DESC' },
      take: 100,
    });
    if (!rows.length) {
      return [];
    }
    const classIds = rows.map((row) => row.classId);
    const contents = await this.contents.find({ where: { classId: In(classIds), status: 'published' } });
    const contentIds = contents.map((item) => item.contentId);
    const progresses = contentIds.length
      ? await this.progress.find({ where: { userId: principal.sub, contentId: In(contentIds) } })
      : [];
    const done = new Set(progresses.filter((item) => item.completedAt).map((item) => item.contentId));
    const stats = new Map<string, { total: number; done: number }>();
    for (const content of contents) {
      if (!content.classId) {
        continue;
      }
      const current = stats.get(content.classId) ?? { total: 0, done: 0 };
      current.total += 1;
      if (done.has(content.contentId)) {
        current.done += 1;
      }
      stats.set(content.classId, current);
    }
    return rows.map((row) => {
      const stat = stats.get(row.classId) ?? { total: 0, done: 0 };
      return {
        ...row,
        contentCount: stat.total,
        completedCount: stat.done,
        percent: stat.total ? Math.round((stat.done / stat.total) * 100) : 0,
      };
    });
  }

  /** 班级详情：已发布内容 + 我的进度 */
  async classDetail(
    classId: string,
    principal: AuthPrincipal,
  ): Promise<{ class: BizLearningClass; contents: Array<ContentSummary & { progress: BizLearningProgress | null }> }> {
    const cls = await this.classes.findOne({ where: { classId } });
    if (!cls || cls.status !== 'published') {
      throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND, '班级不存在或未开放', 404);
    }
    const contents = await this.contents.find({
      where: { classId, status: 'published' },
      order: { createdAt: 'ASC' },
    });
    const contentIds = contents.map((item) => item.contentId);
    const progresses = contentIds.length
      ? await this.progress.find({ where: { userId: principal.sub, contentId: In(contentIds) } })
      : [];
    const progressMap = new Map(progresses.map((item) => [item.contentId, item]));
    return {
      class: cls,
      contents: contents.map((item) => ({ ...this.summary(item), progress: progressMap.get(item.contentId) ?? null })),
    };
  }

  /** 内容广场：已发布内容分页 */
  async contentFeed(query: ListContentsQueryDto): Promise<PageResult<ContentSummary>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.contents.createQueryBuilder('c').where('c.status = :published', { published: 'published' });
    if (query.type) {
      qb.andWhere('c.type = :type', { type: query.type });
    }
    if (query.classId) {
      qb.andWhere('c.classId = :classId', { classId: query.classId });
    }
    if (query.keyword) {
      qb.andWhere('c.title LIKE :keyword', { keyword: `%${query.keyword}%` });
    }
    const [rows, total] = await qb
      .orderBy('c.publishedAt', 'DESC')
      .addOrderBy('c.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(rows.map((row) => this.summary(row)), total, page, pageSize);
  }

  /** 内容详情：浏览计数 + 我的进度 */
  async contentDetail(
    contentId: string,
    principal: AuthPrincipal,
  ): Promise<BizContent & { progress: BizLearningProgress | null }> {
    const content = await this.contents.findOne({ where: { contentId } });
    if (!content || content.status !== 'published') {
      throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND, '内容不存在或未发布', 404);
    }
    await this.contents.increment({ contentId }, 'viewCount', 1);
    content.viewCount += 1;
    const mine = await this.progress.findOne({ where: { userId: principal.sub, contentId } });
    return { ...content, progress: mine };
  }

  /** 上报学习进度：进度单调不回退，≥90% 记完成 */
  async saveProgress(contentId: string, dto: SaveProgressDto, principal: AuthPrincipal): Promise<BizLearningProgress> {
    const content = await this.contents.findOne({ where: { contentId } });
    if (!content || content.status !== 'published') {
      throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND, '内容不存在或未发布', 404);
    }
    let row = await this.progress.findOne({ where: { userId: principal.sub, contentId } });
    if (!row) {
      row = this.progress.create({
        progressId: generateId(IdPrefix.progress),
        userId: principal.sub,
        contentId,
        classId: content.classId,
        positionSec: 0,
        percent: 0,
        completedAt: null,
        lastAt: new Date(),
      });
    }
    row.positionSec = dto.positionSec;
    row.percent = Math.max(row.percent, dto.percent);
    row.lastAt = new Date();
    if (row.percent >= LEARNING_COMPLETE_PERCENT && !row.completedAt) {
      row.completedAt = new Date();
    }
    return this.progress.save(row);
  }

  /** 我的学习：最近学习的内容 */
  async myLearning(principal: AuthPrincipal): Promise<Array<{ progress: BizLearningProgress; content: ContentSummary | null }>> {
    const rows = await this.progress.find({
      where: { userId: principal.sub },
      order: { lastAt: 'DESC' },
      take: 20,
    });
    const contentIds = rows.map((row) => row.contentId);
    const contents = contentIds.length
      ? await this.contents.find({ where: { contentId: In(contentIds) } })
      : [];
    const map = new Map(contents.map((item) => [item.contentId, item]));
    return rows.map((row) => {
      const content = map.get(row.contentId);
      return { progress: row, content: content ? this.summary(content) : null };
    });
  }

  // ---------------- 咨询师创作（C5/Z7） ----------------

  async counselorClasses(principal: AuthPrincipal): Promise<Array<BizLearningClass & { contentCount: number }>> {
    const counselor = await this.resolver.require(principal);
    const rows = await this.classes.find({
      where: { counselorId: counselor.counselorId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
    if (!rows.length) {
      return [];
    }
    const classIds = rows.map((row) => row.classId);
    const contents = await this.contents.find({ where: { classId: In(classIds) } });
    const counts = new Map<string, number>();
    for (const content of contents) {
      if (content.classId) {
        counts.set(content.classId, (counts.get(content.classId) ?? 0) + 1);
      }
    }
    return rows.map((row) => ({ ...row, contentCount: counts.get(row.classId) ?? 0 }));
  }

  async createClass(dto: CreateClassDto, principal: AuthPrincipal, meta: RequestMeta): Promise<BizLearningClass> {
    const counselor = await this.resolver.require(principal);
    const cls = await this.classes.save(
      this.classes.create({
        classId: generateId(IdPrefix.learningClass),
        tenantId: counselor.tenantId,
        title: dto.title,
        description: dto.description ?? null,
        coverUrl: dto.coverUrl ?? null,
        counselorId: counselor.counselorId,
        startAt: this.parseOptionalDate(dto.startAt, '开班时间不合法'),
        endAt: this.parseOptionalDate(dto.endAt, '结班时间不合法'),
        status: 'draft',
        sort: 0,
      }),
    );
    await this.audit.record({
      actor: principal.sub,
      action: 'class.created',
      result: 'success',
      tenantId: counselor.tenantId,
      target: cls.classId,
      after: { title: cls.title },
      ...meta,
    });
    return cls;
  }

  async updateClass(classId: string, dto: UpdateClassDto, principal: AuthPrincipal, meta: RequestMeta): Promise<BizLearningClass> {
    const counselor = await this.resolver.require(principal);
    const cls = await this.requireOwnedClass(classId, counselor.counselorId);
    if (cls.status === 'closed') {
      throw new BusinessException(ErrorCode.CONTENT_STATUS_INVALID, '已结班不可编辑', 409);
    }
    if (dto.title !== undefined) cls.title = dto.title;
    if (dto.description !== undefined) cls.description = dto.description;
    if (dto.coverUrl !== undefined) cls.coverUrl = dto.coverUrl;
    if (dto.startAt !== undefined) cls.startAt = this.parseOptionalDate(dto.startAt, '开班时间不合法');
    if (dto.endAt !== undefined) cls.endAt = this.parseOptionalDate(dto.endAt, '结班时间不合法');
    if (dto.sort !== undefined) cls.sort = dto.sort;
    await this.classes.save(cls);
    await this.audit.record({
      actor: principal.sub,
      action: 'class.updated',
      result: 'success',
      tenantId: cls.tenantId,
      target: cls.classId,
      ...meta,
    });
    return cls;
  }

  async publishClass(classId: string, principal: AuthPrincipal, meta: RequestMeta): Promise<BizLearningClass> {
    const counselor = await this.resolver.require(principal);
    const cls = await this.requireOwnedClass(classId, counselor.counselorId);
    if (cls.status === 'published') {
      return cls;
    }
    if (cls.status !== 'draft') {
      throw new BusinessException(ErrorCode.CONTENT_STATUS_INVALID, '仅草稿班级可发布', 409);
    }
    cls.status = 'published';
    await this.classes.save(cls);
    await this.audit.record({
      actor: principal.sub,
      action: 'class.published',
      result: 'success',
      tenantId: cls.tenantId,
      target: cls.classId,
      ...meta,
    });
    return cls;
  }

  async closeClass(classId: string, principal: AuthPrincipal, meta: RequestMeta): Promise<BizLearningClass> {
    const counselor = await this.resolver.require(principal);
    const cls = await this.requireOwnedClass(classId, counselor.counselorId);
    cls.status = 'closed';
    await this.classes.save(cls);
    await this.audit.record({
      actor: principal.sub,
      action: 'class.closed',
      result: 'success',
      tenantId: cls.tenantId,
      target: cls.classId,
      ...meta,
    });
    return cls;
  }

  async counselorContents(principal: AuthPrincipal, query: ListContentsQueryDto): Promise<PageResult<ContentSummary>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.contents.createQueryBuilder('c').where('c.authorId = :authorId', { authorId: principal.sub });
    if (query.status) {
      qb.andWhere('c.status = :status', { status: query.status });
    }
    if (query.type) {
      qb.andWhere('c.type = :type', { type: query.type });
    }
    if (query.classId) {
      qb.andWhere('c.classId = :classId', { classId: query.classId });
    }
    if (query.keyword) {
      qb.andWhere('c.title LIKE :keyword', { keyword: `%${query.keyword}%` });
    }
    const [rows, total] = await qb
      .orderBy('c.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(rows.map((row) => this.summary(row)), total, page, pageSize);
  }

  async counselorContentDetail(contentId: string, principal: AuthPrincipal): Promise<BizContent> {
    return this.requireOwnedContent(contentId, principal.sub);
  }

  async createContent(dto: CreateContentDto, principal: AuthPrincipal, meta: RequestMeta): Promise<BizContent> {
    const counselor = await this.resolver.require(principal);
    if (dto.classId) {
      await this.requireOwnedClass(dto.classId, counselor.counselorId);
    }
    const content = await this.contents.save(
      this.contents.create({
        contentId: generateId(IdPrefix.content),
        classId: dto.classId ?? null,
        tenantId: counselor.tenantId,
        title: dto.title,
        type: dto.type ?? 'article',
        body: dto.body ?? null,
        mediaUrl: dto.mediaUrl ?? null,
        durationSec: dto.durationSec ?? 0,
        status: 'draft',
        authorId: principal.sub,
      }),
    );
    await this.audit.record({
      actor: principal.sub,
      action: 'content.created',
      result: 'success',
      tenantId: counselor.tenantId,
      target: content.contentId,
      after: { title: content.title, type: content.type },
      ...meta,
    });
    return content;
  }

  async updateContent(contentId: string, dto: UpdateContentDto, principal: AuthPrincipal, meta: RequestMeta): Promise<BizContent> {
    const content = await this.requireOwnedContent(contentId, principal.sub);
    if (content.status === 'pending' || content.status === 'published') {
      throw new BusinessException(ErrorCode.CONTENT_STATUS_INVALID, '审核中或已发布内容不可编辑，请先下架', 409);
    }
    const counselor = await this.resolver.require(principal);
    if (dto.classId) {
      await this.requireOwnedClass(dto.classId, counselor.counselorId);
      content.classId = dto.classId;
    }
    if (dto.title !== undefined) content.title = dto.title;
    if (dto.type !== undefined) content.type = dto.type;
    if (dto.body !== undefined) content.body = dto.body;
    if (dto.mediaUrl !== undefined) content.mediaUrl = dto.mediaUrl;
    if (dto.durationSec !== undefined) content.durationSec = dto.durationSec;
    if (content.status === 'approved') {
      // 已审核内容修改后需重新走审核
      content.status = 'draft';
      content.reviewedBy = null;
      content.reviewedAt = null;
      content.reviewRemark = null;
    }
    await this.contents.save(content);
    await this.audit.record({
      actor: principal.sub,
      action: 'content.updated',
      result: 'success',
      tenantId: content.tenantId,
      target: content.contentId,
      after: { status: content.status },
      ...meta,
    });
    return content;
  }

  /** 提交审核：合规词扫描，命中诊断/疗效承诺直接拒绝并留存命中词 */
  async submitContent(contentId: string, principal: AuthPrincipal, meta: RequestMeta): Promise<BizContent> {
    const content = await this.requireOwnedContent(contentId, principal.sub);
    if (content.status !== 'draft' && content.status !== 'rejected') {
      throw new BusinessException(ErrorCode.CONTENT_STATUS_INVALID, '仅草稿或已驳回内容可提交审核', 409);
    }
    const scan = this.compliance.scan(`${content.title}\n${content.body ?? ''}`);
    content.riskHits = scan.hits.map((hit) => hit.word);
    if (!scan.safe) {
      await this.contents.save(content);
      throw new BusinessException(
        ErrorCode.COMPLIANCE_WORD_HIT,
        '内容包含诊断性或疗效承诺表述，请修改后再提交',
        400,
        { hits: scan.hits },
      );
    }
    content.status = 'pending';
    await this.contents.save(content);
    await this.audit.record({
      actor: principal.sub,
      action: 'content.submitted',
      result: 'success',
      tenantId: content.tenantId,
      target: content.contentId,
      after: { hits: content.riskHits },
      ...meta,
    });
    return content;
  }

  // ---------------- 运营审核台（O2） ----------------

  async adminList(query: ListContentsQueryDto): Promise<PageResult<ContentSummary>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.contents.createQueryBuilder('c');
    if (query.status) {
      qb.andWhere('c.status = :status', { status: query.status });
    }
    if (query.type) {
      qb.andWhere('c.type = :type', { type: query.type });
    }
    if (query.classId) {
      qb.andWhere('c.classId = :classId', { classId: query.classId });
    }
    if (query.keyword) {
      qb.andWhere('c.title LIKE :keyword', { keyword: `%${query.keyword}%` });
    }
    const [rows, total] = await qb
      .orderBy('c.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(rows.map((row) => this.summary(row)), total, page, pageSize);
  }

  async adminDetail(contentId: string): Promise<BizContent> {
    const content = await this.contents.findOne({ where: { contentId } });
    if (!content) {
      throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND, '内容不存在', 404);
    }
    return content;
  }

  async approve(contentId: string, dto: ApproveContentDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizContent> {
    const content = await this.requireContent(contentId);
    if (content.status !== 'pending') {
      throw new BusinessException(ErrorCode.CONTENT_STATUS_INVALID, '仅待审核内容可审核', 409);
    }
    const scan = this.compliance.assertContentSafe(`${content.title}\n${content.body ?? ''}`, '内容');
    content.riskHits = scan.hits.map((hit) => hit.word);
    content.status = 'approved';
    content.reviewedBy = operator.sub;
    content.reviewedAt = new Date();
    content.reviewRemark = dto.remark ?? null;
    await this.contents.save(content);
    await this.notifyAuthor(content, 'content_approved', '内容审核通过', '你的内容已通过审核，等待平台发布');
    await this.audit.record({
      actor: operator.sub,
      action: 'content.approved',
      result: 'success',
      tenantId: operator.tid,
      target: content.contentId,
      after: { remark: dto.remark ?? null },
      ...meta,
    });
    return content;
  }

  async reject(contentId: string, dto: RejectContentDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizContent> {
    const content = await this.requireContent(contentId);
    if (content.status !== 'pending') {
      throw new BusinessException(ErrorCode.CONTENT_STATUS_INVALID, '仅待审核内容可审核', 409);
    }
    content.status = 'rejected';
    content.reviewedBy = operator.sub;
    content.reviewedAt = new Date();
    content.reviewRemark = dto.remark;
    await this.contents.save(content);
    await this.notifyAuthor(content, 'content_rejected', '内容审核未通过', `驳回原因：${dto.remark}`);
    await this.audit.record({
      actor: operator.sub,
      action: 'content.rejected',
      result: 'success',
      tenantId: operator.tid,
      target: content.contentId,
      after: { remark: dto.remark },
      ...meta,
    });
    return content;
  }

  async publish(contentId: string, operator: AuthPrincipal, meta: RequestMeta): Promise<BizContent> {
    const content = await this.requireContent(contentId);
    if (content.status !== 'approved') {
      throw new BusinessException(ErrorCode.CONTENT_STATUS_INVALID, '仅审核通过内容可发布', 409);
    }
    this.compliance.assertContentSafe(`${content.title}\n${content.body ?? ''}`, '内容');
    content.status = 'published';
    content.publishedAt = new Date();
    await this.contents.save(content);
    await this.notifyAuthor(content, 'content_published', '内容已发布', '你的内容已发布，学员可以开始学习');
    await this.audit.record({
      actor: operator.sub,
      action: 'content.published',
      result: 'success',
      tenantId: operator.tid,
      target: content.contentId,
      ...meta,
    });
    return content;
  }

  async offline(contentId: string, operator: AuthPrincipal, meta: RequestMeta): Promise<BizContent> {
    const content = await this.requireContent(contentId);
    if (content.status !== 'published') {
      throw new BusinessException(ErrorCode.CONTENT_STATUS_INVALID, '仅已发布内容可下架', 409);
    }
    content.status = 'offline';
    await this.contents.save(content);
    await this.notifyAuthor(content, 'content_offline', '内容已下架', '你的内容已被平台下架，如有疑问请联系运营');
    await this.audit.record({
      actor: operator.sub,
      action: 'content.offline',
      result: 'success',
      tenantId: operator.tid,
      target: content.contentId,
      ...meta,
    });
    return content;
  }

  // ---------------- 内部工具 ----------------

  private summary(content: BizContent): ContentSummary {
    const { body: _body, ...rest } = content;
    return rest;
  }

  private async requireContent(contentId: string): Promise<BizContent> {
    const content = await this.contents.findOne({ where: { contentId } });
    if (!content) {
      throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND, '内容不存在', 404);
    }
    return content;
  }

  private async requireOwnedContent(contentId: string, authorId: string): Promise<BizContent> {
    const content = await this.requireContent(contentId);
    if (content.authorId !== authorId) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权操作该内容', 403);
    }
    return content;
  }

  private async requireOwnedClass(classId: string, counselorId: string): Promise<BizLearningClass> {
    const cls = await this.classes.findOne({ where: { classId } });
    if (!cls) {
      throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND, '班级不存在', 404);
    }
    if (cls.counselorId !== counselorId) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权操作该班级', 403);
    }
    return cls;
  }

  private async notifyAuthor(content: BizContent, type: string, title: string, body: string): Promise<void> {
    if (!content.authorId) {
      return;
    }
    await this.notifications.push({
      userId: content.authorId,
      tenantId: content.tenantId,
      type,
      title,
      content: `${content.title}：${body}`,
      refType: 'content',
      refId: content.contentId,
    });
  }

  private parseOptionalDate(value: string | undefined, message: string): Date | null {
    if (!value) {
      return null;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, message, 400);
    }
    return date;
  }
}
