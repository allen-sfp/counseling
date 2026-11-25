import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Repository } from 'typeorm';
import { ComplianceService } from '../../common/compliance/compliance.service';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { normalizePage, pageResult, PageResult } from '../../common/utils/page.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  BizXhsAccount,
  BizXhsKeyword,
  BizXhsNote,
  BizXhsScript,
  BizXhsTopic,
} from '../../database/entities/business-xhs.entities';
import { AuditService } from '../audit/audit.service';
import { CreateChannelDto } from '../growth/growth.dto';
import { GrowthService } from '../growth/growth.service';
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

export interface XhsOverview {
  keywords: { active: number };
  topics: { ready: number; used: number };
  notes: {
    byStatus: Record<string, number>;
    published: number;
    totals: { views: number; likes: number; comments: number; collects: number; dms: number; leads: number };
  };
  accounts: { active: number; totalFollowers: number };
  scripts: { active: number };
  topNotes: Array<{ noteId: string; title: string; views: number; leads: number }>;
}

/**
 * 小红书引流（X1-X5）：
 * - X1 关键词库与选题（AI 草稿生成）；
 * - X2 笔记合规审核 → 发布并自动生成渠道码；
 * - X3 账号矩阵（日更上限防封控）；
 * - X4 话术库（按转化率排序）；
 * - X5 数据回填（浏览/赞藏/私信/线索）驱动 ROI。
 */
@Injectable()
export class XhsService {
  constructor(
    @InjectRepository(BizXhsKeyword) private readonly keywords: Repository<BizXhsKeyword>,
    @InjectRepository(BizXhsTopic) private readonly topics: Repository<BizXhsTopic>,
    @InjectRepository(BizXhsAccount) private readonly accounts: Repository<BizXhsAccount>,
    @InjectRepository(BizXhsNote) private readonly notes: Repository<BizXhsNote>,
    @InjectRepository(BizXhsScript) private readonly scripts: Repository<BizXhsScript>,
    private readonly growth: GrowthService,
    private readonly compliance: ComplianceService,
    private readonly audit: AuditService,
  ) {}

  // ---------------- X1 关键词 ----------------

  async listKeywords(query: ListKeywordsQueryDto): Promise<PageResult<BizXhsKeyword>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.keywords.createQueryBuilder('k');
    if (query.keyword) {
      qb.andWhere('k.word LIKE :keyword', { keyword: `%${query.keyword}%` });
    }
    if (query.category) {
      qb.andWhere('k.category = :category', { category: query.category });
    }
    if (query.competition) {
      qb.andWhere('k.competition = :competition', { competition: query.competition });
    }
    qb.andWhere('k.status = :status', { status: query.status ?? 'active' });
    const [items, total] = await qb
      .orderBy('k.searchVolume', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async createKeyword(dto: CreateKeywordDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizXhsKeyword> {
    const exists = await this.keywords.findOne({ where: { word: dto.word, status: 'active' } });
    if (exists) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '关键词已存在', 409);
    }
    const keyword = await this.keywords.save(
      this.keywords.create({
        keywordId: generateId(IdPrefix.xhsKeyword),
        word: dto.word,
        category: dto.category ?? null,
        searchVolume: dto.searchVolume ?? 0,
        competition: dto.competition ?? 'medium',
        intent: dto.intent ?? null,
        status: 'active',
        note: dto.note ?? null,
      }),
    );
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.keyword_created',
      result: 'success',
      tenantId: operator.tid,
      target: keyword.keywordId,
      after: { word: keyword.word },
      ...meta,
    });
    return keyword;
  }

  async updateKeyword(
    keywordId: string,
    dto: UpdateKeywordDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizXhsKeyword> {
    const keyword = await this.requireKeyword(keywordId);
    Object.assign(keyword, {
      word: dto.word ?? keyword.word,
      category: dto.category ?? keyword.category,
      searchVolume: dto.searchVolume ?? keyword.searchVolume,
      competition: dto.competition ?? keyword.competition,
      intent: dto.intent ?? keyword.intent,
      status: dto.status ?? keyword.status,
      note: dto.note ?? keyword.note,
    });
    await this.keywords.save(keyword);
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.keyword_updated',
      result: 'success',
      tenantId: operator.tid,
      target: keywordId,
      after: { ...dto },
      ...meta,
    });
    return keyword;
  }

  async deleteKeyword(keywordId: string, operator: AuthPrincipal, meta: RequestMeta): Promise<{ ok: true }> {
    await this.requireKeyword(keywordId);
    await this.keywords.update({ keywordId }, { status: 'archived' });
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.keyword_archived',
      result: 'success',
      tenantId: operator.tid,
      target: keywordId,
      ...meta,
    });
    return { ok: true };
  }

  // ---------------- X1 选题 ----------------

  async listTopics(query: ListTopicsQueryDto): Promise<PageResult<BizXhsTopic>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.topics.createQueryBuilder('t');
    if (query.status) {
      qb.andWhere('t.status = :status', { status: query.status });
    }
    if (query.keyword) {
      qb.andWhere('t.title LIKE :keyword', { keyword: `%${query.keyword}%` });
    }
    const [items, total] = await qb
      .orderBy('t.score', 'DESC')
      .addOrderBy('t.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async createTopic(dto: CreateTopicDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizXhsTopic> {
    if (dto.keywordIds?.length) {
      await this.assertKeywords(dto.keywordIds);
    }
    const topic = await this.topics.save(
      this.topics.create({
        topicId: generateId(IdPrefix.xhsTopic),
        title: dto.title,
        keywordIds: dto.keywordIds ?? null,
        angle: dto.angle ?? null,
        audience: dto.audience ?? null,
        painPoints: dto.painPoints ?? null,
        status: 'draft',
        score: dto.score ?? 0,
      }),
    );
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.topic_created',
      result: 'success',
      tenantId: operator.tid,
      target: topic.topicId,
      after: { title: topic.title },
      ...meta,
    });
    return topic;
  }

  async updateTopic(
    topicId: string,
    dto: UpdateTopicDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizXhsTopic> {
    const topic = await this.requireTopic(topicId);
    if (dto.keywordIds?.length) {
      await this.assertKeywords(dto.keywordIds);
    }
    Object.assign(topic, {
      title: dto.title ?? topic.title,
      keywordIds: dto.keywordIds ?? topic.keywordIds,
      angle: dto.angle ?? topic.angle,
      audience: dto.audience ?? topic.audience,
      painPoints: dto.painPoints ?? topic.painPoints,
      status: dto.status ?? topic.status,
      score: dto.score ?? topic.score,
    });
    await this.topics.save(topic);
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.topic_updated',
      result: 'success',
      tenantId: operator.tid,
      target: topicId,
      after: { ...dto },
      ...meta,
    });
    return topic;
  }

  /** AI 生成笔记草稿（mock 适配器）：结构化模板 + 关键词话题，生成后进入 ai_draft */
  async generateNote(topicId: string, dto: GenerateNoteDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizXhsNote> {
    const topic = await this.requireTopic(topicId);
    const keywords = topic.keywordIds?.length
      ? await this.keywords.find({ where: { keywordId: In(topic.keywordIds) } })
      : [];
    const words = keywords.map((item) => item.word);
    const tone = dto.tone ?? '温柔而专业';
    const title = `${topic.title}｜${words[0] ?? '心理咨询'}，${tone}地陪着你`;
    const body = [
      `最近很多姐妹私信我：${topic.painPoints ?? '情绪总是反复拉扯，不知道该怎么办'}。`,
      '',
      `如果你也正在经历${topic.audience ?? '情绪低落与自我怀疑'}，想先说一句：这不是你的错。`,
      '',
      `我们可以从「${topic.angle ?? '理解情绪背后的需要'}」开始，一起做三件小事：`,
      '1. 先允许自己难受，给情绪一个被看见的空间；',
      '2. 记录触发点，找到反复出现的模式；',
      '3. 在安全的关系里练习表达，而不是独自消化。',
      '',
      '（本文仅为心理科普，不构成医学建议；如有需要请寻求专业帮助）',
      '',
      words.length ? words.map((word) => `#${word}`).join(' ') : '#心理科普 #情绪',
    ].join('\n');
    const scan = this.compliance.scan(`${title}\n${body}`);
    const note = await this.notes.save(
      this.notes.create({
        noteId: generateId(IdPrefix.xhsNote),
        title: title.slice(0, 128),
        body,
        topicId: topic.topicId,
        accountId: dto.accountId ?? null,
        keywordIds: topic.keywordIds,
        status: 'ai_draft',
        riskHits: scan.hits.map((hit) => hit.word),
      }),
    );
    topic.status = 'used';
    await this.topics.save(topic);
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.note_generated',
      result: 'success',
      tenantId: operator.tid,
      target: note.noteId,
      after: { topicId, tone },
      ...meta,
    });
    return note;
  }

  // ---------------- X2 笔记 ----------------

  async listNotes(query: ListNotesQueryDto): Promise<PageResult<BizXhsNote>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.notes.createQueryBuilder('n');
    if (query.status) {
      qb.andWhere('n.status = :status', { status: query.status });
    }
    if (query.accountId) {
      qb.andWhere('n.accountId = :accountId', { accountId: query.accountId });
    }
    if (query.topicId) {
      qb.andWhere('n.topicId = :topicId', { topicId: query.topicId });
    }
    if (query.keyword) {
      qb.andWhere('n.title LIKE :keyword', { keyword: `%${query.keyword}%` });
    }
    const [items, total] = await qb
      .orderBy('n.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async createNote(dto: CreateNoteDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizXhsNote> {
    if (dto.accountId) {
      await this.requireAccount(dto.accountId);
    }
    if (dto.topicId) {
      await this.requireTopic(dto.topicId);
    }
    if (dto.keywordIds?.length) {
      await this.assertKeywords(dto.keywordIds);
    }
    const note = await this.notes.save(
      this.notes.create({
        noteId: generateId(IdPrefix.xhsNote),
        title: dto.title,
        body: dto.body ?? null,
        topicId: dto.topicId ?? null,
        accountId: dto.accountId ?? null,
        keywordIds: dto.keywordIds ?? null,
        status: 'draft',
        riskHits: null,
      }),
    );
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.note_created',
      result: 'success',
      tenantId: operator.tid,
      target: note.noteId,
      after: { title: note.title },
      ...meta,
    });
    return note;
  }

  async updateNote(noteId: string, dto: UpdateNoteDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizXhsNote> {
    const note = await this.requireNote(noteId);
    if (note.status !== 'draft' && note.status !== 'ai_draft' && note.status !== 'rejected') {
      throw new BusinessException(ErrorCode.XHS_NOTE_STATUS_INVALID, '当前状态不可编辑', 409);
    }
    if (dto.accountId) {
      await this.requireAccount(dto.accountId);
    }
    if (dto.topicId) {
      await this.requireTopic(dto.topicId);
    }
    if (dto.keywordIds?.length) {
      await this.assertKeywords(dto.keywordIds);
    }
    Object.assign(note, {
      title: dto.title ?? note.title,
      body: dto.body ?? note.body,
      topicId: dto.topicId ?? note.topicId,
      accountId: dto.accountId ?? note.accountId,
      keywordIds: dto.keywordIds ?? note.keywordIds,
    });
    await this.notes.save(note);
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.note_updated',
      result: 'success',
      tenantId: operator.tid,
      target: noteId,
      after: { ...dto },
      ...meta,
    });
    return note;
  }

  /** 提交审核：诊断/疗效承诺拦截并留存命中词 */
  async submitNote(noteId: string, operator: AuthPrincipal, meta: RequestMeta): Promise<BizXhsNote> {
    const note = await this.requireNote(noteId);
    if (note.status !== 'draft' && note.status !== 'ai_draft' && note.status !== 'rejected') {
      throw new BusinessException(ErrorCode.XHS_NOTE_STATUS_INVALID, '当前状态不可提交审核', 409);
    }
    const scan = this.compliance.scan(`${note.title}\n${note.body ?? ''}`);
    note.riskHits = scan.hits.map((hit) => hit.word);
    if (!scan.safe) {
      await this.notes.save(note);
      throw new BusinessException(
        ErrorCode.COMPLIANCE_WORD_HIT,
        '笔记包含诊断性或疗效承诺表述，请修改后再提交',
        400,
        { hits: scan.hits },
      );
    }
    note.status = 'pending_review';
    await this.notes.save(note);
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.note_submitted',
      result: 'success',
      tenantId: operator.tid,
      target: noteId,
      after: { hits: note.riskHits },
      ...meta,
    });
    return note;
  }

  async reviewNote(noteId: string, dto: ReviewNoteDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizXhsNote> {
    const note = await this.requireNote(noteId);
    if (note.status !== 'pending_review') {
      throw new BusinessException(ErrorCode.XHS_NOTE_STATUS_INVALID, '仅待审核笔记可审核', 409);
    }
    if (dto.action === 'approve') {
      const scan = this.compliance.assertContentSafe(`${note.title}\n${note.body ?? ''}`, '小红书笔记');
      note.riskHits = scan.hits.map((hit) => hit.word);
      note.status = 'approved';
      note.reviewRemark = dto.remark ?? null;
    } else {
      if (!dto.remark) {
        throw new BusinessException(ErrorCode.PARAM_MISSING, '驳回需填写原因', 400);
      }
      note.status = 'rejected';
      note.reviewRemark = dto.remark;
    }
    await this.notes.save(note);
    await this.audit.record({
      actor: operator.sub,
      action: `xhs.note_${dto.action}`,
      result: 'success',
      tenantId: operator.tid,
      target: noteId,
      after: { remark: dto.remark ?? null },
      ...meta,
    });
    return note;
  }

  /** 发布：校验账号日更上限，自动生成渠道码（X2/G-08） */
  async publishNote(noteId: string, dto: PublishNoteDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizXhsNote> {
    const note = await this.requireNote(noteId);
    if (note.status !== 'approved') {
      throw new BusinessException(ErrorCode.XHS_NOTE_STATUS_INVALID, '仅审核通过笔记可发布', 409);
    }
    if (!note.accountId) {
      throw new BusinessException(ErrorCode.PARAM_MISSING, '请先选择发布账号', 400);
    }
    const account = await this.requireAccount(note.accountId);
    if (account.status !== 'active') {
      throw new BusinessException(ErrorCode.XHS_NOTE_STATUS_INVALID, '账号当前不可发布', 409);
    }
    const todayStart = new Date(new Date().setHours(0, 0, 0, 0));
    const todayCount = await this.notes.count({
      where: { accountId: account.accountId, status: 'published', publishedAt: MoreThanOrEqual(todayStart) },
    });
    if (todayCount >= account.dailyLimit) {
      throw new BusinessException(
        ErrorCode.XHS_NOTE_STATUS_INVALID,
        `账号今日发布已达上限（${account.dailyLimit} 条），请更换账号或明日再发`,
        409,
      );
    }
    const channelPayload: CreateChannelDto = {
      name: `小红书-${note.title}`.slice(0, 128),
      type: 'xhs',
      noteId: note.noteId,
      accountId: account.accountId,
      landingType: dto.landingType ?? 'landing',
      landingRef: dto.landingRef,
      remark: `笔记发布自动生成渠道码`,
    };
    const channel = await this.growth.create(channelPayload, operator, meta);

    note.status = 'published';
    note.publishedAt = new Date();
    note.channelId = channel.channelId;
    note.channelCode = channel.code;
    await this.notes.save(note);

    account.noteCount += 1;
    account.lastPublishAt = new Date();
    await this.accounts.save(account);

    if (note.topicId) {
      await this.topics.update({ topicId: note.topicId }, { status: 'used' });
    }
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.note_published',
      result: 'success',
      tenantId: operator.tid,
      target: noteId,
      after: { channelCode: channel.code, accountId: account.accountId },
      ...meta,
    });
    return note;
  }

  /** X5 数据回填：绝对值覆盖，驱动渠道 ROI */
  async saveMetrics(noteId: string, dto: NoteMetricsDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizXhsNote> {
    const note = await this.requireNote(noteId);
    if (note.status !== 'published' && note.status !== 'platform_rejected') {
      throw new BusinessException(ErrorCode.XHS_NOTE_STATUS_INVALID, '仅已发布笔记可回填数据', 409);
    }
    note.views = dto.views ?? note.views;
    note.likes = dto.likes ?? note.likes;
    note.comments = dto.comments ?? note.comments;
    note.collects = dto.collects ?? note.collects;
    note.dms = dto.dms ?? note.dms;
    note.leads = dto.leads ?? note.leads;
    await this.notes.save(note);
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.note_metrics',
      result: 'success',
      tenantId: operator.tid,
      target: noteId,
      after: { ...dto },
      ...meta,
    });
    return note;
  }

  // ---------------- X3 账号矩阵 ----------------

  async listAccounts(query: ListAccountsQueryDto): Promise<PageResult<BizXhsAccount>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.accounts.createQueryBuilder('a');
    if (query.status) {
      qb.andWhere('a.status = :status', { status: query.status });
    }
    if (query.keyword) {
      qb.andWhere('a.nickname LIKE :keyword', { keyword: `%${query.keyword}%` });
    }
    const [items, total] = await qb
      .orderBy('a.healthScore', 'DESC')
      .addOrderBy('a.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async createAccount(dto: CreateAccountDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizXhsAccount> {
    const account = await this.accounts.save(
      this.accounts.create({
        accountId: generateId(IdPrefix.xhsAccount),
        nickname: dto.nickname,
        xhsUserId: dto.xhsUserId ?? null,
        persona: dto.persona ?? null,
        category: dto.category ?? null,
        followerCount: 0,
        noteCount: 0,
        healthScore: 100,
        status: 'active',
        dailyLimit: dto.dailyLimit ?? 3,
        lastPublishAt: null,
      }),
    );
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.account_created',
      result: 'success',
      tenantId: operator.tid,
      target: account.accountId,
      after: { nickname: account.nickname, persona: account.persona },
      ...meta,
    });
    return account;
  }

  async updateAccount(
    accountId: string,
    dto: UpdateAccountDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizXhsAccount> {
    const account = await this.requireAccount(accountId);
    Object.assign(account, {
      nickname: dto.nickname ?? account.nickname,
      xhsUserId: dto.xhsUserId ?? account.xhsUserId,
      persona: dto.persona ?? account.persona,
      category: dto.category ?? account.category,
      status: dto.status ?? account.status,
      dailyLimit: dto.dailyLimit ?? account.dailyLimit,
      followerCount: dto.followerCount ?? account.followerCount,
      healthScore: dto.healthScore ?? account.healthScore,
    });
    await this.accounts.save(account);
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.account_updated',
      result: 'success',
      tenantId: operator.tid,
      target: accountId,
      after: { ...dto },
      ...meta,
    });
    return account;
  }

  // ---------------- X4 话术库 ----------------

  async listScripts(query: ListScriptsQueryDto): Promise<PageResult<BizXhsScript>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.scripts.createQueryBuilder('s');
    if (query.scene) {
      qb.andWhere('s.scene = :scene', { scene: query.scene });
    }
    qb.andWhere('s.status = :status', { status: query.status ?? 'active' });
    if (query.keyword) {
      qb.andWhere('s.title LIKE :keyword', { keyword: `%${query.keyword}%` });
    }
    const [items, total] = await qb
      .orderBy('s.conversionRate', 'DESC')
      .addOrderBy('s.useCount', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async createScript(dto: CreateScriptDto, operator: AuthPrincipal, meta: RequestMeta): Promise<BizXhsScript> {
    this.compliance.assertContentSafe(dto.content, '话术');
    const script = await this.scripts.save(
      this.scripts.create({
        scriptId: generateId(IdPrefix.xhsScript),
        scene: dto.scene,
        title: dto.title,
        content: dto.content,
        tags: dto.tags ?? null,
        useCount: 0,
        conversionRate: 0,
        status: 'active',
      }),
    );
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.script_created',
      result: 'success',
      tenantId: operator.tid,
      target: script.scriptId,
      after: { scene: script.scene, title: script.title },
      ...meta,
    });
    return script;
  }

  async updateScript(
    scriptId: string,
    dto: UpdateScriptDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizXhsScript> {
    const script = await this.requireScript(scriptId);
    if (dto.content) {
      this.compliance.assertContentSafe(dto.content, '话术');
    }
    Object.assign(script, {
      scene: dto.scene ?? script.scene,
      title: dto.title ?? script.title,
      content: dto.content ?? script.content,
      tags: dto.tags ?? script.tags,
      status: dto.status ?? script.status,
      conversionRate: dto.conversionRate ?? script.conversionRate,
      useCount: dto.useCount ?? script.useCount,
    });
    await this.scripts.save(script);
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.script_updated',
      result: 'success',
      tenantId: operator.tid,
      target: scriptId,
      after: { ...dto },
      ...meta,
    });
    return script;
  }

  async deleteScript(scriptId: string, operator: AuthPrincipal, meta: RequestMeta): Promise<{ ok: true }> {
    await this.requireScript(scriptId);
    await this.scripts.update({ scriptId }, { status: 'archived' });
    await this.audit.record({
      actor: operator.sub,
      action: 'xhs.script_archived',
      result: 'success',
      tenantId: operator.tid,
      target: scriptId,
      ...meta,
    });
    return { ok: true };
  }

  // ---------------- 概览（X5） ----------------

  async overview(): Promise<XhsOverview> {
    const keywordActive = await this.keywords.count({ where: { status: 'active' } });
    const topicReady = await this.topics.count({ where: { status: 'ready' } });
    const topicUsed = await this.topics.count({ where: { status: 'used' } });
    const accountActive = await this.accounts.count({ where: { status: 'active' } });
    const accountRows = await this.accounts.find();
    const scriptActive = await this.scripts.count({ where: { status: 'active' } });
    const noteRows = await this.notes.find();
    const byStatus: Record<string, number> = {};
    const totals = { views: 0, likes: 0, comments: 0, collects: 0, dms: 0, leads: 0 };
    for (const note of noteRows) {
      byStatus[note.status] = (byStatus[note.status] ?? 0) + 1;
      totals.views += note.views;
      totals.likes += note.likes;
      totals.comments += note.comments;
      totals.collects += note.collects;
      totals.dms += note.dms;
      totals.leads += note.leads;
    }
    const topNotes = [...noteRows]
      .filter((note) => note.status === 'published')
      .sort((a, b) => b.leads - a.leads || b.views - a.views)
      .slice(0, 5)
      .map((note) => ({ noteId: note.noteId, title: note.title, views: note.views, leads: note.leads }));
    return {
      keywords: { active: keywordActive },
      topics: { ready: topicReady, used: topicUsed },
      notes: {
        byStatus,
        published: byStatus.published ?? 0,
        totals,
      },
      accounts: {
        active: accountActive,
        totalFollowers: accountRows.reduce((sum, account) => sum + account.followerCount, 0),
      },
      scripts: { active: scriptActive },
      topNotes,
    };
  }

  // ---------------- 内部工具 ----------------

  private async requireKeyword(keywordId: string): Promise<BizXhsKeyword> {
    const keyword = await this.keywords.findOne({ where: { keywordId } });
    if (!keyword) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '关键词不存在', 404);
    }
    return keyword;
  }

  private async assertKeywords(keywordIds: string[]): Promise<void> {
    const rows = await this.keywords.find({ where: { keywordId: In(keywordIds) } });
    if (rows.length !== keywordIds.length) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '存在无效的关键词', 400);
    }
  }

  private async requireTopic(topicId: string): Promise<BizXhsTopic> {
    const topic = await this.topics.findOne({ where: { topicId } });
    if (!topic) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '选题不存在', 404);
    }
    return topic;
  }

  private async requireNote(noteId: string): Promise<BizXhsNote> {
    const note = await this.notes.findOne({ where: { noteId } });
    if (!note) {
      throw new BusinessException(ErrorCode.XHS_NOTE_NOT_FOUND, '笔记不存在', 404);
    }
    return note;
  }

  private async requireAccount(accountId: string): Promise<BizXhsAccount> {
    const account = await this.accounts.findOne({ where: { accountId } });
    if (!account) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '账号不存在', 404);
    }
    return account;
  }

  private async requireScript(scriptId: string): Promise<BizXhsScript> {
    const script = await this.scripts.findOne({ where: { scriptId } });
    if (!script) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '话术不存在', 404);
    }
    return script;
  }
}
