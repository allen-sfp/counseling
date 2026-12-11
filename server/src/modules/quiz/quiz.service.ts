import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BusinessException } from '../../common/exceptions/business.exception';
import { ErrorCode } from '../../common/constants/error-code';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { generateId, IdPrefix } from '../../common/utils/id.util';
import {
  BizQuiz,
  BizQuizQuestion,
  BizQuizSession,
  BizQuizResult,
  BizRiskEvent,
  BizDailyCheckin,
  BizEmotionJournal,
  QuizAnswer,
  QuizDimension,
} from '../../database/entities/miniapp-quiz.entities';
import { ComplianceService } from '../../common/compliance/compliance.service';
import { NotificationService } from '../shared/notification.service';
import { AuditService } from '../audit/audit.service';
import {
  BizScale,
  BizScaleQuestion,
} from '../../database/entities/business-assessment.entities';
import { AnswerDto, QuizListQueryDto, StartSessionDto } from './quiz.dto';
import { scoreEngine, ScoreBand, ScoreQuestion, ScoreResult, ScoreRule } from './score.engine';
import { funReading, FunTypeReading } from './fun-type-readings';
import { scaleReading } from './scale-readings';
import {
  AUDIENCES,
  FUN_CATEGORIES,
  FUN_QUIZ_TAGS,
  WANT_TO_TEST,
} from './v06-catalog';
import { pickDaily, guideQuizIdFor } from './daily-bank';
import { SocialGrowthService } from './social-growth.service';

/** 题库维度中文标签（与 scales_v2.0.json / manifest 一致），用于图片题维度分展示 */
const IMAGE_DIMENSION_LABELS: Record<string, string> = {
  逻辑推理: '逻辑推理',
  图形推理: '图形推理',
  类比思维: '类比思维',
  观察力: '观察力',
  专注力: '专注力',
  数字观察: '数字观察',
};

/** 图片合辑 → 参与的题型（对齐 manifest packs.types，seed 阶段图片题统一存 IMAGE_ALL） */
const PACK_DIMENSIONS: Record<string, string[]> = {
  brain_quick: ['逻辑推理', '图形推理', '类比思维', '观察力', '专注力'],
  logic_pro: ['逻辑推理', '图形推理', '类比思维', '观察力'],
  focus_mini: ['观察力', '专注力', '数字观察'],
};

/** 版权闸门：仅 ready + allowed* 可下发（T-37/T-70） */
function launchReady(scale: BizScale): boolean {
  return (
    scale.launchStatus === 'ready' &&
    (scale.commercialUse === 'allowed' ||
      scale.commercialUse === 'allowed_with_attribution' ||
      scale.commercialUse === 'allowed_with_caution') &&
    scale.status === 'published'
  );
}

interface ResolvedQuiz {
  quizId: string;
  kind: 'fun_text' | 'fun_image' | 'scale';
  name: string;
  scale?: BizScale;
  pack?: BizQuiz;
}

@Injectable()
export class QuizService {
  private readonly logger = new Logger(QuizService.name);

  constructor(
    @InjectRepository(BizQuiz)
    private readonly quizzes: Repository<BizQuiz>,
    @InjectRepository(BizQuizQuestion)
    private readonly quizQuestions: Repository<BizQuizQuestion>,
    @InjectRepository(BizQuizSession)
    private readonly sessions: Repository<BizQuizSession>,
    @InjectRepository(BizQuizResult)
    private readonly results: Repository<BizQuizResult>,
    @InjectRepository(BizRiskEvent)
    private readonly riskEvents: Repository<BizRiskEvent>,
    @InjectRepository(BizDailyCheckin)
    private readonly dailyCheckins: Repository<BizDailyCheckin>,
    @InjectRepository(BizEmotionJournal)
    private readonly journals: Repository<BizEmotionJournal>,
    @InjectRepository(BizScale)
    private readonly scales: Repository<BizScale>,
    @InjectRepository(BizScaleQuestion)
    private readonly scaleQuestions: Repository<BizScaleQuestion>,
    private readonly compliance: ComplianceService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
    private readonly dataSource: DataSource,
    private readonly social: SocialGrowthService,
  ) {}

  // ---------------- 列表与首页 ----------------

  /** 测试列表：趣味 + 专业量表统一视图（T-02/T-28/T-31） */
  async list(query: QuizListQueryDto) {
    const qb = this.quizzes
      .createQueryBuilder('q')
      .where('q.status = :status', { status: 'online' })
      .andWhere('q.deletedAt IS NULL');
    if (query.kind) qb.andWhere('q.kind = :kind', { kind: query.kind });
    if (query.category) qb.andWhere('q.category = :category', { category: query.category });
    const packs = await qb.orderBy('q.sort', 'ASC').getMany();

    const items = packs.map((p) => ({
      quizId: p.quizId,
      name: this.pickTitle(p, query.ab),
      kind: p.kind,
      category: p.category,
      coverUrl: p.coverUrl,
      metric: p.metric,
      questionCount: p.questionCount,
      estimatedMinutes: p.estimatedMinutes,
      testedCount: p.testedCount,
    }));

    // 专业量表（仅可上线、版权闸门通过）
    const scaleQb = this.scales.createQueryBuilder('s').where('1 = 1');
    if (query.category) scaleQb.andWhere('s.category = :category', { category: query.category });
    const allScales = await scaleQb.orderBy('s.sort', 'ASC').getMany();
    const scaleItems = allScales
      .filter(launchReady)
      .map((s) => ({
        quizId: s.code,
        name: s.name,
        kind: 'scale' as const,
        category: s.category,
        description: s.description,
        questionCount: s.questionCount,
        estimatedMinutes: s.durationMin,
        isPaid: s.isPaid,
      }));

    return { items: [...items, ...scaleItems], total: items.length + scaleItems.length };
  }

  /** 首页信息流：v0.6 结构优先，旧字段保留兼容历史页面 */
  async home() {
    const online = await this.quizzes.find({
      where: { status: 'online' },
      order: { sort: 'ASC' },
    });
    const packs = online.map((p) => ({
      quizId: p.quizId,
      name: p.name,
      kind: p.kind,
      category: p.category,
      coverUrl: p.coverUrl,
      metric: p.metric,
      questionCount: p.questionCount,
      testedCount: p.testedCount,
    }));
    const readyScales = (await this.scales.find()).filter(launchReady);
    const professional = readyScales.slice(0, 6).map((s) => ({
      quizId: s.code,
      name: s.name,
      questionCount: s.questionCount,
      durationMin: s.durationMin,
      category: s.category,
    }));

    // ---------- v0.6 新增结构 ----------
    const funText = packs.filter((p) => p.kind === 'fun_text');
    const funByCategory = FUN_CATEGORIES.map((c) => ({
      ...c,
      quizzes: funText.filter((p) => (FUN_QUIZ_TAGS[p.quizId] ?? []).includes(c.code)),
    }));
    const scaleByCode = new Map(readyScales.map((s) => [s.code, s]));
    const audiences = this.toAudienceGroups(scaleByCode, false);

    // v0.6.5：「想测什么」四宫格每项绑定一套主推测评，附上完整 QuizItem，
    // 前端拿到后直接 openQuiz / openScale 打开对应测评，不再统一跳分类页。
    const wantToTest = WANT_TO_TEST.map((w) => {
      const pack = w.kind === 'fun_text' ? funText.find((p) => p.quizId === w.quizId) : undefined;
      const scale = w.kind === 'scale' ? readyScales.find((s) => s.code === w.quizId) : undefined;
      const quiz = pack
        ? {
            quizId: pack.quizId,
            name: pack.name,
            kind: 'fun_text' as const,
            category: pack.category,
            coverUrl: pack.coverUrl,
            metric: pack.metric,
            questionCount: pack.questionCount,
            testedCount: pack.testedCount,
          }
        : scale
          ? {
              quizId: scale.code,
              name: scale.name,
              kind: 'scale' as const,
              category: scale.category,
              description: scale.description,
              questionCount: scale.questionCount,
              durationMin: scale.durationMin,
            }
          : null;
      return { ...w, quiz };
    });

    // v0.7.5：每日一问按自然日确定性选题，首页只下发今日题（不再下发全量 3 题）
    const picked = pickDaily();
    const today = {
      questionId: picked.question.id,
      date: picked.dateStr,
      dayNo: picked.dayNo,
      tag: picked.question.tag,
      q: picked.question.q,
      options: picked.question.options.map((o) => o.label),
      guideQuizId: guideQuizIdFor(picked.question.tag),
    };

    return {
      // ===== v0.6 字段 =====
      wantToTest,
      daily: today,
      dailyQuestions: [{ q: picked.question.q, a: today.options }],
      funCategories: funByCategory,
      funQuizzes: funText,
      audiences,
      // DEPRECATED（v0.6.5）：以下为原型期硬编码演示数据，与真实咨询师目录不一致。
      // 首页 / 分类页 / 搜索页统一改走 /api/c/counselors（catalogApi.counselors()），
      // 避免「首页列表」与「更多列表」对不上。保留字段仅为兼容旧版前端，勿再使用。
      counselors: [
        { name: '林老师', title: '国家二级心理咨询师', tags: ['情绪', '职场压力'], serve: 328, rate: '98%', price: 299, color: '#8E86B8' },
        { name: '陈老师', title: '注册心理师', tags: ['婚姻家庭', '亲子'], serve: 512, rate: '97%', price: 359, color: '#6E9083' },
        { name: '周老师', title: '国家二级心理咨询师', tags: ['青少年', '学习压力'], serve: 186, rate: '99%', price: 269, color: '#D98657' },
      ],
      // ===== 旧字段（兼容其它页面）=====
      hero: packs[0] ?? null,
      hot: packs.slice(0, 5),
      imagePacks: packs.filter((p) => p.kind === 'fun_image'),
      professional,
      // v0.7.5：dailySign「今日一签」概念作废，统一为「今日一问」；保留字段仅兼容旧前端
      dailySign: null,
      highlightCards: packs.slice(0, 4),
    };
  }

  // ---------------- 每日一问（v0.7.5） ----------------

  /** 按 UTC 天数差计算连续打卡天数：今天没打卡则从昨天往前数 */
  private calcStreak(dates: string[], todayStr: string): number {
    const uniq = [...new Set(dates)].sort().reverse();
    if (!uniq.length) return 0;
    const set = new Set(uniq);
    const dayMs = 86400000;
    const [y, m, d] = todayStr.split('-').map(Number);
    const cursor = new Date(Date.UTC(y, m - 1, d));
    // 今天没打卡，从昨天开始算（保留到昨天的连续记录）
    if (!set.has(todayStr)) cursor.setTime(cursor.getTime() - dayMs);
    let streak = 0;
    while (true) {
      const key = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}-${String(cursor.getUTCDate()).padStart(2, '0')}`;
      if (!set.has(key)) break;
      streak += 1;
      cursor.setTime(cursor.getTime() - dayMs);
    }
    return streak;
  }

  /** 今日一问详情：题目 + 打卡状态 + 连续天数 + 今日回应；登录用户才有打卡态 */
  async dailyDetail(principal?: AuthPrincipal) {
    const picked = pickDaily();
    const q = picked.question;
    let answeredToday = false;
    let myOptionIndex: number | null = null;
    let streak = 0;

    if (principal?.sub) {
      const rows = await this.dailyCheckins.find({
        where: { userId: principal.sub },
        order: { checkDate: 'DESC' },
        take: 400,
      });
      streak = this.calcStreak(rows.map((r) => r.checkDate), picked.dateStr);
      const mine = rows.find((r) => r.checkDate === picked.dateStr);
      if (mine) {
        answeredToday = true;
        myOptionIndex = mine.optionIndex;
      }
    }

    const options = q.options.map((o, i) => ({
      label: o.label,
      echo: answeredToday && myOptionIndex === i ? o.echo : undefined,
    }));

    return {
      questionId: q.id,
      date: picked.dateStr,
      dayNo: picked.dayNo,
      tag: q.tag,
      q: q.q,
      options,
      guideQuizId: guideQuizIdFor(q.tag),
      answeredToday,
      myOptionIndex,
      echo:
        answeredToday && myOptionIndex !== null && q.options[myOptionIndex]
          ? q.options[myOptionIndex].echo
          : null,
      streak,
    };
  }

  /** 每日打卡：每用户每天一条，重复提交幂等返回首次结果 */
  async dailyCheckin(dto: { questionId: string; optionIndex: number }, principal: AuthPrincipal) {
    const picked = pickDaily();
    const q = picked.question;
    if (dto.questionId !== q.id) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '题目已过期，请刷新后再答', 400);
    }
    const idx = Number(dto.optionIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= q.options.length) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '选项无效', 400);
    }

    // 幂等：以 (user_id, check_date) 唯一索引为准，先查后插
    const existing = await this.dailyCheckins.findOne({
      where: { userId: principal.sub, checkDate: picked.dateStr },
    });
    if (existing) {
      const echo = q.options[existing.optionIndex]?.echo ?? null;
      return {
        checkinId: existing.checkinId,
        date: picked.dateStr,
        questionId: q.id,
        optionIndex: existing.optionIndex,
        echo,
        streak: await this.dailyStreak(principal.sub, picked.dateStr),
        duplicate: true,
      };
    }

    const checkinId = generateId('dc_');
    try {
      await this.dailyCheckins.insert({
        checkinId,
        userId: principal.sub,
        tenantId: principal.tid || 'platform',
        checkDate: picked.dateStr,
        questionId: q.id,
        optionIndex: idx,
      });
    } catch (e) {
      // 并发重复插入撞唯一索引：回查已有记录，仍幂等成功
      const raced = await this.dailyCheckins.findOne({
        where: { userId: principal.sub, checkDate: picked.dateStr },
      });
      if (raced) {
        return {
          checkinId: raced.checkinId,
          date: picked.dateStr,
          questionId: q.id,
          optionIndex: raced.optionIndex,
          echo: q.options[raced.optionIndex]?.echo ?? null,
          streak: await this.dailyStreak(principal.sub, picked.dateStr),
          duplicate: true,
        };
      }
      throw e;
    }

    // v1.0：连续打卡勋章（daily_checkin，连续7天）在成功打卡后触发解锁
    const unlockedBadges = await this.social.unlockBadges(principal.sub, 'daily_checkin');
    return {
      checkinId,
      date: picked.dateStr,
      questionId: q.id,
      optionIndex: idx,
      echo: q.options[idx].echo,
      streak: await this.dailyStreak(principal.sub, picked.dateStr),
      duplicate: false,
      unlockedBadges,
    };
  }

  private async dailyStreak(userId: string, todayStr: string): Promise<number> {
    const rows = await this.dailyCheckins.find({
      where: { userId },
      order: { checkDate: 'DESC' },
      take: 400,
    });
    return this.calcStreak(rows.map((r) => r.checkDate), todayStr);
  }

  // ---------------- 情绪日记（v0.8.0） ----------------

  /** 今天日期串：与每日一问共用同一口径（pickDaily 基于本地自然日） */
  private todayStr(): string {
    return pickDaily().dateStr;
  }

  /** 情绪日记今日数据：合并每日一问，前端一页拿全 */
  async journalToday(principal?: AuthPrincipal) {
    const dateStr = this.todayStr();
    let journal: Record<string, unknown> | null = null;
    let streak = 0;
    if (principal?.sub) {
      const mine = await this.journals.findOne({
        where: { userId: principal.sub, journalDate: dateStr },
      });
      if (mine) journal = this.journalView(mine);
      const rows = await this.journals.find({
        where: { userId: principal.sub },
        order: { journalDate: 'DESC' },
        take: 400,
      });
      streak = this.calcStreak(rows.map((r) => r.journalDate), dateStr);
    }
    // 复用每日一问详情，内嵌为「今天的小问题」
    const daily = await this.dailyDetail(principal);
    return { date: dateStr, journal, streak, daily };
  }

  /** 保存今日日记：每用户每天一条，重复保存覆盖；命中危机词走 G-23（只留痕不存原文） */
  async journalSave(
    dto: { emotion: string; intensity: number; content?: string; tags?: string[] },
    principal: AuthPrincipal,
  ) {
    const dateStr = this.todayStr();
    const emotion = String(dto.emotion || '').slice(0, 16);
    const intensity = Number(dto.intensity);
    if (!emotion || !Number.isInteger(intensity) || intensity < 1 || intensity > 5) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '情绪或强度无效', 400);
    }
    const content = typeof dto.content === 'string' ? dto.content.slice(0, 500) : '';
    const tags = Array.isArray(dto.tags) ? dto.tags.slice(0, 6).map((t) => String(t).slice(0, 16)) : [];

    // G-23：自由文本命中危机词 → 硬中断（不保存日记正文）+ 中性求助入口 + 通知 + 审计
    const crisis = this.compliance.detectCrisis(content);
    if (crisis.level === 'high') {
      await this.recordJournalCrisis(principal, dateStr, crisis.hits);
      return {
        blocked: true,
        crisis: true,
        message:
          '我看到你写下了让自己担心的内容。先别一个人扛着——请联系身边可信的人，或拨打全国心理援助热线 12356，紧急时拨打 110 / 120。',
        hotline: '12356',
      };
    }

    const existing = await this.journals.findOne({
      where: { userId: principal.sub, journalDate: dateStr },
    });
    const journalId = existing?.journalId || generateId('ej_');
    await this.journals.save(
      this.journals.create({
        id: existing?.id,
        journalId,
        tenantId: principal.tid || 'platform',
        userId: principal.sub,
        journalDate: dateStr,
        emotion,
        intensity,
        content: content || null,
        tags: JSON.stringify(tags),
      } as Partial<BizEmotionJournal>),
    );
    // v1.0：情绪记录勋章（journal_save，7篇）在保存后触发解锁
    const unlockedBadges = await this.social.unlockBadges(principal.sub, 'journal_save');
    return {
      blocked: false,
      crisis: false,
      unlockedBadges,
      journal: {
        journalId,
        date: dateStr,
        emotion,
        intensity,
        content,
        tags,
      },
    };
  }

  /** 日记历史：按用户隔离，供日历回看 */
  async journalHistory(principal: AuthPrincipal, days = 30) {
    const take = Math.min(Math.max(Number(days) || 30, 1), 90);
    const since = new Date();
    since.setDate(since.getDate() - (take - 1));
    const sinceStr = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`;
    const rows = await this.journals.find({
      where: { userId: principal.sub },
      order: { journalDate: 'DESC' },
      take,
    });
    return { items: rows.filter((r) => r.journalDate >= sinceStr).map((r) => this.journalView(r)) };
  }

  /** 情绪洞察：近 N 天分布与高频标签，只做客观描述、不推断心理状态 */
  async journalInsight(principal: AuthPrincipal, days = 7) {
    const take = Math.min(Math.max(Number(days) || 7, 1), 30);
    const since = new Date();
    since.setDate(since.getDate() - (take - 1));
    const sinceStr = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`;
    const rows = (await this.journals.find({
      where: { userId: principal.sub },
      order: { journalDate: 'DESC' },
      take,
    })).filter((r) => r.journalDate >= sinceStr);

    const emotionCount: Record<string, number> = {};
    const tagCount: Record<string, number> = {};
    for (const r of rows) {
      emotionCount[r.emotion] = (emotionCount[r.emotion] || 0) + 1;
      let tags: string[] = [];
      try { tags = JSON.parse(r.tags || '[]'); } catch { tags = []; }
      for (const t of tags) tagCount[t] = (tagCount[t] || 0) + 1;
    }
    const distribution = Object.entries(emotionCount)
      .map(([emotion, count]) => ({ emotion, count }))
      .sort((a, b) => b.count - a.count);
    const topTags = Object.entries(tagCount)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
    return { days: take, total: rows.length, distribution, topTags };
  }

  private journalView(r: BizEmotionJournal) {
    let tags: string[] = [];
    try { tags = JSON.parse(r.tags || '[]'); } catch { tags = []; }
    return {
      journalId: r.journalId,
      date: r.journalDate,
      emotion: r.emotion,
      intensity: r.intensity,
      content: r.content || '',
      tags,
    };
  }

  /** 情绪日记危机留痕：复用 biz_risk_event + 通知 + 审计，不写日记原文（G-23） */
  private async recordJournalCrisis(
    principal: AuthPrincipal,
    dateStr: string,
    hits: string[],
  ): Promise<void> {
    const refId = `journal_${dateStr}`;
    try {
      await this.riskEvents.save(
        this.riskEvents.create({
          tenantId: principal.tid || 'platform',
          sessionId: refId.slice(0, 64),
          userId: principal.sub,
          quizId: null,
          triggerRule: 'journal.crisis_detected',
          level: 'high',
          action: 'show_hotline',
        } as Partial<BizRiskEvent>),
      );
      await this.notifications.push({
        userId: principal.sub,
        tenantId: principal.tid || undefined,
        type: 'journal_crisis',
        title: '来自情绪日记的一条提醒',
        content: '你今天写下的内容让我们有些担心你。若需要支持，请联系咨询师或拨打 12356。',
        refType: 'emotion_journal',
        refId,
      });
      await this.audit.record({
        actor: principal.sub,
        action: 'journal.crisis_detected',
        result: 'success',
        tenantId: principal.tid || '',
        target: refId,
        after: { hits, action: 'show_hotline', date: dateStr },
      });
    } catch (error) {
      this.logger.warn(`情绪日记危机留痕失败 user=${principal.sub}：${(error as Error).message}`);
    }
  }

  /** 分类页 v0.6：两分区数据（趣味8分类 + 专业5人群），一次返回 */
  async catalog() {
    const online = await this.quizzes.find({
      where: { status: 'online' },
      order: { sort: 'ASC' },
    });
    const funText = online
      .filter((p) => p.kind === 'fun_text')
      .map((p) => ({
        quizId: p.quizId,
        name: p.name,
        desc: (p.metric ?? '') as string | null,
        kind: p.kind,
        category: p.category,
        questionCount: p.questionCount,
        estimatedMinutes: p.estimatedMinutes,
        testedCount: p.testedCount,
        tags: FUN_QUIZ_TAGS[p.quizId] ?? [],
      }));
    const funCategories = FUN_CATEGORIES.map((c) => ({
      ...c,
      quizzes: funText.filter((p) => p.tags.includes(c.code)),
    }));
    const readyScales = (await this.scales.find()).filter(launchReady);
    const scaleByCode = new Map(readyScales.map((s) => [s.code, s]));
    const audiences = this.toAudienceGroups(scaleByCode, true);
    return { funCategories, funQuizzes: funText, audiences };
  }

  /**
   * 把 5 人群配置 + 量表字典组装为前端展示结构。
   * primary（本阶段重点）排在前面并打标，其余为跨阶段通用量表。
   */
  private toAudienceGroups(scaleByCode: Map<string, BizScale>, withDescription: boolean) {
    return AUDIENCES.map((a) => {
      const primary = a.primary as readonly string[];
      const scales = a.scales
        .map((code) => scaleByCode.get(code))
        .filter((s): s is BizScale => Boolean(s))
        .map((s) => ({
          quizId: s.code,
          name: s.name,
          questionCount: s.questionCount,
          durationMin: s.durationMin,
          category: s.category,
          ...(withDescription ? { description: s.description } : {}),
          primary: primary.includes(s.code),
        }))
        .sort((x, y) => Number(y.primary) - Number(x.primary));
      return {
        name: a.name,
        label: a.label,
        stage: a.stage,
        icon: a.icon,
        desc: a.desc,
        color: a.color,
        tint: a.tint,
        note: a.note,
        primaryCount: primary.length,
        scales,
      };
    });
  }

  private pickTitle(pack: BizQuiz, ab?: 'A' | 'B'): string {
    if (ab && pack.abTitles?.[ab]) return pack.abTitles[ab] as string;
    return pack.name;
  }

  // ---------------- 会话与答题 ----------------

  /** 创建答题会话（T-07/T-11）：服务端下发题目，绝不下发正确答案与计分规则 */
  async start(dto: StartSessionDto, principal: AuthPrincipal) {
    const target = await this.resolve(dto.quizId);
    const tenantId = principal.tid || 'platform';

    const session = this.sessions.create({
      tenantId,
      sessionId: generateId(IdPrefix.quizSession),
      userId: principal.sub || null,
      deviceId: dto.deviceId ?? null,
      quizId: target.quizId,
      kind: target.kind,
      status: 'ongoing',
      currentNo: 0,
      answers: {},
      startedAt: new Date(),
    });
    await this.sessions.save(session);

    const questions = await this.publicQuestions(target);
    return {
      sessionId: session.sessionId,
      quizId: target.quizId,
      kind: target.kind,
      name: target.name,
      questions,
      total: questions.length,
    };
  }

  /** 恢复会话（断点续答 T-10） */
  async resume(sessionId: string, principal: AuthPrincipal) {
    const session = await this.ownSession(sessionId, principal);
    const target = await this.resolve(session.quizId).catch(() => null);
    const questions = target ? await this.publicQuestions(target) : [];
    return {
      sessionId: session.sessionId,
      quizId: session.quizId,
      kind: session.kind,
      // v0.7.20：返回干净 name，前端答题页用它覆盖 URL 传参编码串（%XX 乱码）
      name: target?.name ?? '',
      status: session.status,
      currentNo: session.currentNo,
      answers: session.answers ?? {},
      questions,
    };
  }

  /**
   * 单题作答（T-09/T-27）：服务端记录答案 + 实时风险检测。
   * 风险题命中立即中断（G-23），写审计表，不生成报告、不消耗额度、不进入支付链路。
   */
  async answer(sessionId: string, dto: AnswerDto, principal: AuthPrincipal) {
    const session = await this.ownSession(sessionId, principal);
    if (session.status !== 'ongoing') {
      throw new BusinessException(ErrorCode.SESSION_STATUS_INVALID, '该测评已结束或已中断', 409);
    }
    const scoring = await this.scoreContext(session.quizId);
    if (dto.no < 1 || dto.no > scoring.questions.length) {
      throw new BusinessException(ErrorCode.ANSWER_INVALID, '题号超出范围', 400, { no: dto.no });
    }
    const validOption = scoring.questions[dto.no - 1];
    const optionValues = (validOption.options ?? []).map((o) => o.value ?? o.label);
    if (validOption.type !== 'image' && optionValues.length > 0 && !optionValues.includes(dto.option)) {
      throw new BusinessException(ErrorCode.ANSWER_INVALID, '选项不在合法范围内', 400, { no: dto.no });
    }
    if (validOption.type === 'image' && !['A', 'B', 'C', 'D'].includes(dto.option.toUpperCase())) {
      throw new BusinessException(ErrorCode.ANSWER_INVALID, '图片题选项须为 A-D', 400, { no: dto.no });
    }

    const answers: Record<string, QuizAnswer> = { ...(session.answers ?? {}) };
    // 选项大小写策略按计分方法区分：
    // - type_match（趣味文字题）：选项 value 即结果类型 key（小写如 sunny），必须原样保存，
    //   否则 typeLabels['SUNNY'] 查不到，结果标签会退化成英文大写 key。
    // - dimension_sum（图片题）：correct 为大写 A-D，计分靠大小写敏感比对，须归一化大写。
    // - sum（专业量表）：按 options.value 原样匹配，前面校验已用原样值，这里保持原样。
    const normalized =
      scoring.rule.method === 'dimension_sum' ? dto.option.toUpperCase() : dto.option;
    answers[String(dto.no)] = {
      option: normalized,
      durationMs: dto.durationMs ?? 0,
    };
    session.answers = answers;
    session.currentNo = Math.max(session.currentNo, dto.no);

    // 实时风险判定：仅专业量表有风险题号，图片题/趣味题不触发
    if (scoring.rule.riskQuestionSeqs?.includes(dto.no)) {
      const q = scoring.questions[dto.no - 1];
      const picked = (q.options ?? []).find((o) => (o.value ?? o.label) === dto.option);
      const hitScore = picked?.score ?? 0;
      if (hitScore > 0) {
        session.status = 'interrupted';
        await this.sessions.save(session);
        await this.riskEvents.save(
          this.riskEvents.create({
            tenantId: session.tenantId,
            sessionId: session.sessionId,
            userId: session.userId,
            quizId: session.quizId,
            triggerRule: `Q${dto.no}>0`,
            level: 'high',
            action: 'interrupt',
          }),
        );
        return {
          interrupt: true,
          level: 'high',
          message: '检测到可能需要关注的内容，测评已暂停。请寻求专业支持。',
        };
      }
    }

    await this.sessions.save(session);
    return {
      interrupt: false,
      no: dto.no,
      currentNo: session.currentNo,
      total: scoring.questions.length,
      finished: Object.keys(answers).length >= scoring.questions.length,
    };
  }

  /** 提交完成并计分（T-13～T-16）：生成结果，报告默认 basic（概览），解锁走额度/支付 */
  async submit(sessionId: string, principal: AuthPrincipal) {
    const session = await this.ownSession(sessionId, principal);
    if (session.status !== 'ongoing') {
      throw new BusinessException(ErrorCode.SESSION_STATUS_INVALID, '该测评已结束或已中断', 409);
    }
    const scoring = await this.scoreContext(session.quizId);
    const answers = (session.answers ?? {}) as Record<string, QuizAnswer>;
    const answeredCount = Object.keys(answers).length;
    if (answeredCount < scoring.questions.length) {
      throw new BusinessException(ErrorCode.ANSWER_INVALID, `还有 ${scoring.questions.length - answeredCount} 题未作答`, 400);
    }

    const scored = scoreEngine.score(
      scoring.rule,
      scoring.questions,
      answers,
      scoring.dimensionLabels ?? IMAGE_DIMENSION_LABELS,
    );
    if (scored.riskHit) {
      // 兜底：一次性提交路径同样硬中断
      session.status = 'interrupted';
      await this.sessions.save(session);
      await this.riskEvents.save(
        this.riskEvents.create({
          tenantId: session.tenantId,
          sessionId: session.sessionId,
          userId: session.userId,
          quizId: session.quizId,
          triggerRule: `Q${scored.riskHitSeq}>0`,
          level: 'high',
          action: 'interrupt',
        }),
      );
      return { interrupt: true, level: 'high', reportId: null };
    }

    session.status = 'completed';
    session.submittedAt = new Date();
    await this.sessions.save(session);
    await this.bumpTestedCount(session.quizId);

    const result = this.results.create({
      tenantId: session.tenantId,
      reportId: generateId(IdPrefix.quizReport),
      sessionId: session.sessionId,
      userId: session.userId,
      quizId: session.quizId,
      total: scored.total,
      totalMax: scored.totalMax,
      level: scored.level,
      resultType: scored.resultType,
      resultLabel: scored.resultLabel,
      dimensions: scored.dimensions as QuizDimension[],
      riskLevel: scored.riskLevel,
      // v0.6：报告全免费，不再区分 basic/quota/paid
      unlockStatus: 'paid',
    });
    await this.results.save(result);

    // v1.0 图鉴勋章：测评提交触发（含按 quizId 的收藏家勋章）
    const unlockedBadges = await this.social.unlockBadges(session.userId ?? '', 'quiz_submit');
    const collectionBadges = await this.social.unlockBadges(
      session.userId ?? '',
      `quiz_submit_${session.quizId}`,
    );

    return {
      interrupt: false,
      ...this.toClientScore(scored, result, session.quizId, scoring.rule.method),
      unlockedBadges: [...unlockedBadges, ...collectionBadges],
    };
  }

  /**
   * v0.6.6 最近测评列表：按当前用户从库里取真实历史。
   * 此前 t11「最近测评」只读前端内存 quizStore，App 重启/刷新后记录全丢。
   */
  async myReports(principal: AuthPrincipal, limit = 20) {
    const take = Math.min(Math.max(Number(limit) || 20, 1), 50);
    const rows = await this.results.find({
      where: { userId: principal.sub },
      order: { createdAt: 'DESC' },
      take,
    });
    if (!rows.length) return { items: [], total: 0 };

    // 一次性补齐测试名与类型：趣味题在 biz_quiz，专业量表在 biz_scale(code)
    const [packs, scales] = await Promise.all([
      this.quizzes.find({ select: ['quizId', 'name', 'kind'] }),
      this.scales.find({ select: ['code', 'name'] }),
    ]);
    const packMap = new Map(packs.map((p) => [p.quizId, p]));
    const scaleMap = new Map(scales.map((s) => [s.code, s]));

    const items = rows.map((r) => {
      const pack = packMap.get(r.quizId);
      const scale = scaleMap.get(r.quizId);
      return {
        reportId: r.reportId,
        quizId: r.quizId,
        quizName: scale?.name || pack?.name || r.quizId,
        kind: scale ? 'scale' : pack?.kind || 'fun_text',
        level: r.level,
        resultLabel: r.resultLabel,
        createdAt: r.createdAt,
      };
    });
    return { items, total: items.length };
  }

  /** 报告详情（v0.6）：全部报告免费开放，始终返回完整解读；仅高风险仍受硬中断口径约束 */
  async report(reportId: string, principal: AuthPrincipal) {
    const result = await this.results.findOne({ where: { reportId } });
    if (!result) throw new BusinessException(ErrorCode.REPORT_NOT_FOUND, '报告不存在', 404);
    if (result.userId && result.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权查看他人报告', 403);
    }
    // v0.7.12：趣味题（type_match）的 total 是「命中票数」而非得分，语义需与方法一起下发，
    // 否则前端会把它当分数显示成 8/12。结论层面补一段类型解读，避免只有四个字的类型名。
    const method = await this.methodOf(result.quizId);
    const total = result.total ?? 0;
    const totalMax = result.totalMax ?? 0;
    const reading = method === 'type_match' ? funReading(result.quizId, result.resultType) : null;
    return {
      reportId: result.reportId,
      quizId: result.quizId,
      level: result.level,
      resultType: result.resultType,
      resultLabel: result.resultLabel,
      dimensions: result.dimensions,
      total: result.total,
      totalMax: result.totalMax,
      method,
      matchPercent:
        method === 'type_match' && totalMax > 0 ? Math.round((total / totalMax) * 100) : null,
      reading,
      // v1.2：量表三段式结构化解读（现状/建议/求助）；趣味题走 reading，量表走 scaleReading
      scaleReading: method === 'type_match' ? null : scaleReading(result.quizId, result.level),
      riskLevel: result.riskLevel,
      unlockStatus: result.unlockStatus,
      unlocked: true,
      suggestion: (await this.suggestionFor(result)) ?? reading?.summary ?? null,
      disclaimer: '本报告为自我觉察工具，不作医学诊断，不能替代专业评估。',
    };
  }

  /** 供 quota 模块解锁时调用 */
  async findResult(reportId: string): Promise<BizQuizResult | null> {
    return this.results.findOne({ where: { reportId } });
  }

  // ---------------- 内部方法 ----------------

  private async ownSession(sessionId: string, principal: AuthPrincipal): Promise<BizQuizSession> {
    const session = await this.sessions.findOne({ where: { sessionId } });
    if (!session) throw new BusinessException(ErrorCode.SESSION_NOT_FOUND, '会话不存在', 404);
    if (session.userId && session.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权访问该会话', 403);
    }
    return session;
  }

  private async resolve(quizId: string): Promise<ResolvedQuiz> {
    // 量表：业务标识在 code 列（如 PHQ9）
    const scale = await this.scales.findOne({ where: { code: quizId } });
    if (scale) {
      if (!launchReady(scale)) {
        throw new BusinessException(ErrorCode.SCALE_NOT_LAUNCHED, '该量表暂不可测（版权或上线状态限制）', 403);
      }
      return { quizId: scale.code, kind: 'scale', name: scale.name, scale };
    }
    // 趣味/图片合辑
    const pack = await this.quizzes.findOne({ where: { quizId, status: 'online' } });
    if (!pack) throw new BusinessException(ErrorCode.QUIZ_NOT_FOUND, '测试不存在', 404);
    return { quizId: pack.quizId, kind: pack.kind, name: pack.name, pack };
  }

  /** 下发前端的题目：剥离 correct / score，避免泄题与计分篡改 */
  private async publicQuestions(target: ResolvedQuiz) {
    const { questions, raw } = await this.scoreContext(target.quizId);
    return questions.map((q, i) => {
      const row = raw[i] as
        | { title?: string; text?: string; stemImage?: string; optionImages?: string[] }
        | undefined;
      return {
        no: q.no,
        type: q.type,
        dimension: q.dimension,
        text: q.type === 'image' ? undefined : (row?.title ?? row?.text),
        stemImage: row?.stemImage,
        optionImages: row?.optionImages,
        options: q.options?.map((o) => ({ label: o.label, value: o.value })),
      };
    });
  }

  /** 计分上下文：服务端权威题目 + 规则（含 correct / score / risk） */
  private async scoreContext(quizId: string): Promise<{
    questions: ScoreQuestion[];
    rule: ScoreRule;
    raw: unknown[];
    dimensionLabels?: Record<string, string>;
  }> {
    const scale = await this.scales.findOne({ where: { code: quizId } });
    let questions: ScoreQuestion[] = [];
    let rule: ScoreRule = { method: 'sum' };
    let raw: unknown[] = [];
    let dimensionLabels: Record<string, string> | undefined;

    if (scale) {
      const rows = await this.scaleQuestions.find({
        where: { scaleId: scale.scaleId },
        order: { seq: 'ASC' },
      });
      raw = rows;
      questions = rows.map((r) => ({
        no: r.seq,
        type: r.type as ScoreQuestion['type'],
        dimension: r.dimension,
        reverse: r.reverse,
        options: r.options,
      }));
      const sr = (scale.scoringRule ?? {}) as {
        method?: string;
        bands?: ScoreBand[];
        riskQuestionSeqs?: number[];
      };
      rule = {
        method: (sr.method as ScoreRule['method']) ?? 'sum',
        bands: sr.bands,
        riskQuestionSeqs: sr.riskQuestionSeqs ?? [],
      };
    } else {
      const pack = await this.quizzes.findOne({ where: { quizId } });

      if (pack?.kind === 'fun_text') {
        // 趣味文字题：按 quizId 存题，选项 value 即结果类型 key，规则在服务端 scoringRule。
        const rows = await this.quizQuestions.find({
          where: { tenantId: pack.tenantId, quizId },
          order: { no: 'ASC' },
        });
        raw = rows;
        // v1.0：fun_text 也承载维度自评（exam_state_dim，sum 方法），需透传 dimension/reverse，
        // 否则 sum 引擎按 key 累加时所有题落到同一桶，雷达图失效。
        questions = rows.map((r) => ({
          no: r.no,
          type: r.type as ScoreQuestion['type'],
          dimension: r.dimension,
          reverse: r.reverse,
          options: r.options,
        }));
        const sr = (pack.scoringRule ?? {}) as {
          method?: ScoreRule['method'];
          typeLabels?: Record<string, string>;
          bands?: ScoreBand[];
          dimensionLabels?: Record<string, string>;
        };
        rule = {
          method: sr.method ?? 'type_match',
          typeLabels: sr.typeLabels,
          bands: sr.bands,
        };
        if (sr.dimensionLabels) dimensionLabels = sr.dimensionLabels;
      } else {
        const dimensions = pack ? PACK_DIMENSIONS[pack.quizId] : undefined;
        let rows = await this.quizQuestions.find({
          where: { quizId: 'IMAGE_ALL' },
          order: { no: 'ASC' },
        });
        if (dimensions) {
          const filtered = rows.filter((r) => r.dimension && dimensions.includes(r.dimension));
          if (filtered.length > 0) rows = filtered;
        }
        if (pack?.questionCount && rows.length > pack.questionCount) {
          rows = rows.slice(0, pack.questionCount);
        }
        raw = rows;
        // 图片题 seed 的 no 为题库全局编号（如 31~42），但作答校验/计分按 1..N 连续下标，
        // 故按展示顺序重编号为 1..N（raw[i] 与 questions[i] 仍一一对应）。
        questions = rows.map((r, i) => ({
          no: i + 1,
          type: 'image',
          dimension: r.dimension,
          correct: r.correct,
        }));
        const sc = (pack?.scoringRule ?? {}) as {
          levels?: ScoreBand[];
          per_correct?: number;
          wrong?: number;
        };
        rule = {
          method: 'dimension_sum',
          bands: sc.levels,
          perCorrect: sc.per_correct ?? 1,
          wrong: sc.wrong ?? 0,
        };
      }
    }

    return { questions, rule, raw, dimensionLabels };
  }

  private toClientScore(
    scored: ScoreResult,
    result: BizQuizResult,
    quizId: string,
    method: ScoreRule['method'],
  ) {
    const matchPercent =
      method === 'type_match' && scored.totalMax > 0
        ? Math.round((scored.total / scored.totalMax) * 100)
        : null;
    const reading: FunTypeReading | null =
      method === 'type_match' ? funReading(quizId, scored.resultType) : null;
    const scaleRead =
      method === 'type_match' ? null : scaleReading(quizId, scored.level);
    return {
      total: scored.total,
      totalMax: scored.totalMax,
      method,
      matchPercent,
      reading,
      scaleReading: scaleRead,
      level: scored.level,
      dimensions: scored.dimensions,
      resultType: scored.resultType,
      resultLabel: scored.resultLabel,
      suggestion: scored.suggestion ?? reading?.summary ?? null,
      riskLevel: scored.riskLevel,
      reportId: result.reportId,
      unlocked: true,
    };
  }

  /** 报告的计分方法：量表查 biz_scale.code，趣味/图片题查 biz_quiz.quiz_id */
  private async methodOf(quizId: string): Promise<ScoreRule['method']> {
    const scale = await this.scales.findOne({ where: { code: quizId } });
    const scaleRule = (scale?.scoringRule ?? null) as { method?: ScoreRule['method'] } | null;
    if (scaleRule?.method) return scaleRule.method;
    const pack = await this.quizzes.findOne({ where: { quizId } });
    const packRule = (pack?.scoringRule ?? null) as { method?: ScoreRule['method'] } | null;
    return packRule?.method ?? 'sum';
  }

  private async suggestionFor(result: BizQuizResult): Promise<string | null> {
    if (!result.quizId) return null;
    const scale = await this.scales.findOne({ where: { code: result.quizId } });
    if (!scale?.scoringRule) return null;
    const bands = (scale.scoringRule as { bands?: ScoreBand[] }).bands ?? [];
    const band = bands.find((b) => b.label === result.level);
    return band?.suggestion ?? band?.action ?? null;
  }

  private async bumpTestedCount(quizId: string): Promise<void> {
    await this.quizzes
      .createQueryBuilder()
      .update(BizQuiz)
      .set({ testedCount: () => 'tested_count + 1' })
      .where('quiz_id = :quizId', { quizId })
      .execute()
      .catch((error: Error) => this.logger.warn(`更新热度失败: ${error.message}`));
  }
}
