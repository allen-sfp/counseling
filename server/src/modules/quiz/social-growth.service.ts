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
  BizQuizPairing,
  BizQuizAnswerGuest,
  BizPairingReport,
  BizBadgeDef,
  BizUserBadge,
  QuizDimension,
} from '../../database/entities/miniapp-quiz.entities';
import { scoreEngine, ScoreQuestion, ScoreRule } from './score.engine';
import { funReading } from './fun-type-readings';
import {
  pairingReading,
  RADAR_DIFF_COPY,
  BADGE_SEED_ROWS,
} from '../../database/seeds/data/fun-quiz-v2-seed';

const CRISIS_WORDS = ['自杀', '自伤', '不想活', '活不下去', '伤害自己', '结束生命', '割腕', '跳楼'];

/** 勋章/互测不涉及答案正文落库，只存选项与分数（合规：最小必要） */
@Injectable()
export class SocialGrowthService {
  private readonly logger = new Logger(SocialGrowthService.name);

  constructor(
    @InjectRepository(BizQuizPairing)
    private readonly pairings: Repository<BizQuizPairing>,
    @InjectRepository(BizQuizAnswerGuest)
    private readonly answers: Repository<BizQuizAnswerGuest>,
    @InjectRepository(BizPairingReport)
    private readonly reports: Repository<BizPairingReport>,
    @InjectRepository(BizBadgeDef)
    private readonly badgeDefs: Repository<BizBadgeDef>,
    @InjectRepository(BizUserBadge)
    private readonly userBadges: Repository<BizUserBadge>,
    @InjectRepository(BizQuiz)
    private readonly quizzes: Repository<BizQuiz>,
    @InjectRepository(BizQuizQuestion)
    private readonly quizQuestions: Repository<BizQuizQuestion>,
    private readonly dataSource: DataSource,
  ) {}

  // ---------------- 互测 ----------------

  /** P-01：发起互测，返回 shareToken + 分享路径 */
  async createPairing(quizId: string, mode: 'type_match' | 'perspective', principal: AuthPrincipal) {
    const pack = await this.quizzes.findOne({ where: { quizId, status: 'online' } });
    if (!pack) throw new BusinessException(ErrorCode.QUIZ_NOT_FOUND, '测试不存在', 404);
    const token = generateId('pr_', 18);
    const pairing = this.pairings.create({
      tenantId: principal.tid || 'platform',
      pairingId: generateId(IdPrefix.quizSession),
      quizId,
      mode,
      initiatorId: principal.sub,
      partnerId: null,
      token,
      status: 'pending',
    });
    await this.pairings.save(pairing);
    return {
      pairingId: pairing.pairingId,
      token,
      mode,
      quizId,
      sharePath: `/pages/quiz/t35?token=${token}&role=partner`,
      disclaimer: '娱乐参考，非心理测评；不分享也能查看自己的结果。',
    };
  }

  /** P-02：游客打开分享卡，无需登录拉题目 */
  async pairingDetail(token: string) {
    const pairing = await this.pairings.findOne({ where: { token } });
    if (!pairing) throw new BusinessException(ErrorCode.SESSION_NOT_FOUND, '互测链接不存在或已失效', 404);
    const pack = await this.quizzes.findOne({ where: { quizId: pairing.quizId } });
    if (!pack) throw new BusinessException(ErrorCode.QUIZ_NOT_FOUND, '测试不存在', 404);
    const rows = await this.quizQuestions.find({
      where: { tenantId: pack.tenantId, quizId: pairing.quizId },
      order: { no: 'ASC' },
    });
    const sr = (pack.scoringRule ?? {}) as {
      method?: ScoreRule['method'];
      dimensionLabels?: Record<string, string>;
    };
    return {
      token,
      quizId: pairing.quizId,
      mode: pairing.mode,
      name: pack.name,
      questionCount: rows.length,
      dimensionLabels: sr.dimensionLabels ?? null,
      questions: rows.map((q) => ({
        no: q.no,
        type: q.type,
        dimension: q.dimension,
        text: q.text,
        options: (q.options ?? []).map((o) => ({ label: o.label, value: o.value })),
      })),
      disclaimer: '娱乐参考，非心理测评。你的答案只用于本次对比，不会公开展示。',
    };
  }

  /** P-02/P-07：游客提交答案（危机词硬中断，不落答案正文） */
  async submitAnswer(
    token: string,
    role: 'self' | 'partner',
    answers: Record<string, string>,
    principal?: AuthPrincipal,
  ) {
    const pairing = await this.pairings.findOne({ where: { token } });
    if (!pairing) throw new BusinessException(ErrorCode.SESSION_NOT_FOUND, '互测链接不存在', 404);
    const detail = await this.pairingDetail(token);

    // P-07：选项 label 命中危机词时走 G-23（只检查 label，不存用户输入正文）
    const hit = Object.values(answers).some((v) =>
      CRISIS_WORDS.some((w) => String(v).includes(w)),
    );
    if (hit) {
      return { interrupt: true, level: 'high', message: '检测到可能需要关注的内容，已暂停。请寻求专业支持。' };
    }

    const answerCount = Object.keys(answers).length;
    if (answerCount < detail.questionCount) {
      throw new BusinessException(
        ErrorCode.ANSWER_INVALID,
        `还有 ${detail.questionCount - answerCount} 题未作答`,
        400,
      );
    }

    // 复用统一计分引擎（服务端权威规则，前端只提交选项）
    const rows = await this.quizQuestions.find({
      where: { tenantId: 'platform', quizId: pairing.quizId },
      order: { no: 'ASC' },
    });
    const pack = await this.quizzes.findOne({ where: { quizId: pairing.quizId } });
    const sr = (pack?.scoringRule ?? {}) as {
      method?: ScoreRule['method'];
      typeLabels?: Record<string, string>;
      dimensionLabels?: Record<string, string>;
    };
    const method = pairing.mode === 'perspective' ? 'sum' : (sr.method ?? 'type_match');
    const questions: ScoreQuestion[] = rows.map((r) => ({
      no: r.no,
      type: r.type as ScoreQuestion['type'],
      dimension: r.dimension,
      reverse: r.reverse,
      options: r.options,
    }));
    const scored = scoreEngine.score(
      { method, typeLabels: sr.typeLabels },
      questions,
      Object.fromEntries(Object.entries(answers).map(([no, v]) => [no, { option: v }])),
      sr.dimensionLabels,
    );

    // 同一角色重复提交：覆盖（幂等）
    const existing = await this.answers.findOne({ where: { pairingId: pairing.pairingId, role } });
    const payload = {
      userId: principal?.sub ?? null,
      answersJson: answers,
      resultType: scored.resultType,
      dimensionScores: scored.dimensions as QuizDimension[],
    };
    if (existing) {
      await this.answers.update({ id: existing.id }, payload);
    } else {
      await this.answers.save(
        this.answers.create({
          tenantId: pairing.tenantId,
          answerId: generateId('pa_'),
          pairingId: pairing.pairingId,
          role,
          ...payload,
        }),
      );
    }

    const selfDone = await this.answers.count({ where: { pairingId: pairing.pairingId, role: 'self' } });
    const partnerDone = await this.answers.count({ where: { pairingId: pairing.pairingId, role: 'partner' } });
    let reportId: string | null = null;
    let unlockedBadges: string[] = [];
    if (selfDone > 0 && partnerDone > 0) {
      const built = await this.buildReport(pairing);
      reportId = built.reportId;
      // 只把「当前答题用户」本次解锁的勋章返回，供前端弹解锁浮层。
      // 按 principal.sub 精确匹配配对双方；游客答题（无 sub）不弹，登录归属后由 claimAnswer 补发。
      if (principal?.sub === pairing.initiatorId) unlockedBadges = built.unlockedByInitiator;
      else if (principal?.sub && principal.sub === pairing.partnerId) unlockedBadges = built.unlockedByPartner;
    }

    return {
      interrupt: false,
      role,
      resultType: scored.resultType,
      resultLabel: scored.resultLabel,
      dimensions: scored.dimensions,
      reading: method === 'type_match' ? funReading(pairing.quizId, scored.resultType) : null,
      bothDone: selfDone > 0 && partnerDone > 0,
      reportId,
      // v1.0：本次解锁勋章（可能为空），前端据此弹浮层
      unlockedBadges,
      // P-03：游客答完引导登录保存
      needClaim: !principal?.sub,
    };
  }

  /** P-03：登录成功后把游客答案归属到账号 */
  async claimAnswer(token: string, role: 'self' | 'partner', principal: AuthPrincipal) {
    const pairing = await this.pairings.findOne({ where: { token } });
    if (!pairing) throw new BusinessException(ErrorCode.SESSION_NOT_FOUND, '互测链接不存在', 404);
    const answer = await this.answers.findOne({ where: { pairingId: pairing.pairingId, role } });
    if (!answer) throw new BusinessException(ErrorCode.ANSWER_INVALID, '没有可归属的答案', 404);
    if (answer.userId !== principal.sub) {
      await this.answers.update({ id: answer.id }, { userId: principal.sub });
    }
    if (role === 'partner') {
      await this.pairings.update({ id: pairing.id }, { partnerId: principal.sub });
    }
    // v1.0：游客答题时未登录无法解锁，这里归属后补触发，返回本次解锁勋章供前端弹浮层
    const evt = pairing.mode === 'perspective' ? 'perspective_done' : 'pairing_done';
    const bothDone = await this.answers.count({ where: { pairingId: pairing.pairingId } }) >= 2;
    const unlockedBadges = bothDone ? await this.unlockBadges(principal.sub, evt) : [];
    return { claimed: true, role, unlockedBadges };
  }

  /** P-04：对比报告仅配对双方可见，第三方 403 */
  async getReport(reportId: string, principal: AuthPrincipal) {
    const report = await this.reports.findOne({ where: { reportId } });
    if (!report) throw new BusinessException(ErrorCode.REPORT_NOT_FOUND, '报告不存在', 404);
    const pairing = await this.pairings.findOne({ where: { pairingId: report.pairingId } });
    if (!pairing) throw new BusinessException(ErrorCode.SESSION_NOT_FOUND, '配对不存在', 404);
    const allowed = new Set([pairing.initiatorId, pairing.partnerId].filter(Boolean));
    if (!allowed.has(principal.sub)) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权查看他人互测报告', 403);
    }
    return {
      reportId: report.reportId,
      mode: report.mode,
      pairingId: pairing.pairingId,
      comparison: report.comparisonJson,
      radar: report.radarJson,
      createdAt: report.createdAt,
      disclaimer: '差异描述仅供彼此了解，不代表能力或价值高低，也不构成任何诊断。',
    };
  }

  private async buildReport(pairing: BizQuizPairing): Promise<{
    reportId: string;
    unlockedByInitiator: string[];
    unlockedByPartner: string[];
  }> {
    const evt = pairing.mode === 'perspective' ? 'perspective_done' : 'pairing_done';
    const existing = await this.reports.findOne({ where: { pairingId: pairing.pairingId } });
    if (existing) {
      const a = await this.unlockBadges(pairing.initiatorId, evt);
      const b = pairing.partnerId ? await this.unlockBadges(pairing.partnerId, evt) : [];
      return { reportId: existing.reportId, unlockedByInitiator: a, unlockedByPartner: b };
    }

    const [self, partner] = await Promise.all([
      this.answers.findOne({ where: { pairingId: pairing.pairingId, role: 'self' } }),
      this.answers.findOne({ where: { pairingId: pairing.pairingId, role: 'partner' } }),
    ]);
    if (!self || !partner) throw new BusinessException(ErrorCode.ANSWER_INVALID, '双方答案不齐', 400);

    let comparison: Record<string, unknown> | null = null;
    let radar: Record<string, unknown> | null = null;

    if (pairing.mode === 'perspective') {
      // P-05：雷达图双层数据 + 差异话术（{dim} 由前端替换）
      const selfDims = (self.dimensionScores ?? []) as QuizDimension[];
      const partnerDims = (partner.dimensionScores ?? []) as QuizDimension[];
      const mapDims = (list: QuizDimension[]) =>
        Object.fromEntries(list.map((d) => [d.key, { score: d.score, max: d.max ?? 5, label: d.label }]));
      const keys = [...new Set([...selfDims, ...partnerDims].map((d) => d.key))];
      const diffs = keys
        .map((k) => {
          const s = selfDims.find((d) => d.key === k)?.score ?? 0;
          const p = partnerDims.find((d) => d.key === k)?.score ?? 0;
          const label = selfDims.find((d) => d.key === k)?.label ?? k;
          const scene = Math.abs(s - p) <= 1 ? 'close' : s > p ? 'self_high' : 'self_low';
          return { key: k, label, self: s, partner: p, diff: s - p, scene, copy: RADAR_DIFF_COPY[scene] };
        })
        .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
      const pack = await this.quizzes.findOne({ where: { quizId: pairing.quizId } });
      const sr = (pack?.scoringRule ?? {}) as { dimensionLabels?: Record<string, string> };
      radar = {
        dimensions: keys.map((k) => ({
          key: k,
          label: sr.dimensionLabels?.[k] ?? k,
          self: mapDims(selfDims)[k]?.score ?? 0,
          partner: mapDims(partnerDims)[k]?.score ?? 0,
          max: 5,
        })),
        diffs,
        maxDiffCopy: RADAR_DIFF_COPY.max_diff.replace('{dim}', diffs[0]?.label ?? ''),
        minDiffCopy: RADAR_DIFF_COPY.min_diff.replace('{dim}', diffs[diffs.length - 1]?.label ?? ''),
      };
    } else {
      const selfReading = funReading(pairing.quizId, self.resultType);
      const partnerReading = funReading(pairing.quizId, partner.resultType);
      comparison = {
        selfType: self.resultType,
        partnerType: partner.resultType,
        selfLabel: selfReading?.label ?? self.resultType,
        partnerLabel: partnerReading?.label ?? partner.resultType,
        selfReading,
        partnerReading,
        // P-08：只描述互补，不作价值高低判断
        reading: pairingReading(pairing.quizId, self.resultType ?? '', partner.resultType ?? ''),
      };
    }

    const reportId = generateId(IdPrefix.quizReport);
    await this.reports.save(
      this.reports.create({
        tenantId: pairing.tenantId,
        reportId,
        pairingId: pairing.pairingId,
        mode: pairing.mode,
        comparisonJson: comparison,
        radarJson: radar,
      }),
    );
    await this.pairings.update({ id: pairing.id }, { status: 'completed' });

    const unlockedByInitiator = await this.unlockBadges(pairing.initiatorId, evt);
    const unlockedByPartner = pairing.partnerId ? await this.unlockBadges(pairing.partnerId, evt) : [];
    return { reportId, unlockedByInitiator, unlockedByPartner };
  }

  // ---------------- 勋章规则引擎 ----------------

  /**
   * B-01/B-04：事件驱动、幂等解锁；user_id + badge_key 唯一索引防重复。
   * 计数口径：用 biz_user_badge 同事件解锁数 + 当前业务表实际数，避免引入额外计数表。
   */
  async unlockBadges(userId: string, eventType: string): Promise<string[]> {
    if (!userId) return [];
    let defs = await this.badgeDefs.find({ where: { eventType } });
    // 兼容用户 SQL 里的收集家事件（按 quizId 触发）
    if (defs.length === 0 && eventType.startsWith('quiz_submit_')) {
      defs = await this.badgeDefs.find({ where: { eventType } });
    }
    if (defs.length === 0) return [];
    const unlocked: string[] = [];
    for (const def of defs) {
      const dup = await this.userBadges.findOne({ where: { userId, badgeKey: def.badgeKey } });
      if (dup) continue;
      const count = await this.countEvent(userId, def.eventType);
      if (count < def.needCount) continue;
      try {
        await this.userBadges.insert({
          tenantId: 'platform',
          userId,
          badgeKey: def.badgeKey,
          sourceEvent: def.eventType,
        });
        unlocked.push(def.badgeKey);
      } catch (err) {
        // 并发下唯一键冲突视为已解锁，静默跳过
        this.logger.debug(`勋章 ${def.badgeKey} 并发解锁跳过: ${(err as Error).message}`);
      }
    }
    return unlocked;
  }

  private async countEvent(userId: string, eventType: string): Promise<number> {
    switch (eventType) {
      case 'quiz_submit':
        return this.dataSource.query(
          'SELECT COUNT(*) AS n FROM biz_quiz_result WHERE user_id = ?',
          [userId],
        ).then((r: { n: number }[]) => Number(r?.[0]?.n ?? 0));
      case 'journal_save':
        return this.dataSource.query(
          'SELECT COUNT(*) AS n FROM biz_emotion_journal WHERE user_id = ?',
          [userId],
        ).then((r: { n: number }[]) => Number(r?.[0]?.n ?? 0));
      case 'daily_checkin':
        return this.dataSource.query(
          'SELECT COUNT(DISTINCT check_date) AS n FROM biz_daily_checkin WHERE user_id = ?',
          [userId],
        ).then((r: { n: number }[]) => Number(r?.[0]?.n ?? 0));
      case 'pairing_done':
      case 'perspective_done':
        return this.pairings.count({ where: { initiatorId: userId, status: 'completed' } });
      default: {
        // 按具体测评计数的收集类勋章：quiz_submit_<quizId>（含星座/智商/游戏等所有趣味测评）
        if (eventType.startsWith('quiz_submit_')) {
          const quizId = eventType.replace('quiz_submit_', '');
          const rows = await this.dataSource.query(
            'SELECT COUNT(DISTINCT report_id) AS n FROM biz_quiz_result WHERE user_id = ? AND quiz_id = ?',
            [userId, quizId],
          );
          return Number(rows?.[0]?.n ?? 0);
        }
        return 0;
      }
    }
  }

  /** B-02：图鉴列表（已解锁/未解锁） */
  async listBadges(principal: AuthPrincipal) {
    let defs = await this.badgeDefs.find({ order: { sort: 'ASC' } });
    if (defs.length === 0) {
      // 迁移后种子尚未执行时的兜底，保证页面不空
      defs = BADGE_SEED_ROWS.map((b, i) => ({
        id: String(i),
        tenantId: 'platform',
        badgeKey: b.badgeKey,
        name: b.name,
        emoji: b.emoji,
        category: b.category,
        eventType: b.eventType,
        needCount: b.needCount,
        description: b.description,
        sort: i,
      })) as unknown as BizBadgeDef[];
    }
    const owned = await this.userBadges.find({ where: { userId: principal.sub } });
    const ownedMap = new Map(owned.map((o) => [o.badgeKey, o]));
    const items = defs.map((d) => ({
      badgeKey: d.badgeKey,
      name: d.name,
      emoji: d.emoji,
      category: d.category,
      description: d.description,
      needCount: d.needCount,
      unlocked: ownedMap.has(d.badgeKey),
      unlockedAt: ownedMap.get(d.badgeKey)?.unlockedAt ?? null,
    }));
    return { items, unlocked: items.filter((i) => i.unlocked).length, total: items.length };
  }
}
