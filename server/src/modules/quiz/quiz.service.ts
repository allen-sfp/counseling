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
  QuizAnswer,
  QuizDimension,
} from '../../database/entities/miniapp-quiz.entities';
import {
  BizScale,
  BizScaleQuestion,
} from '../../database/entities/business-assessment.entities';
import { AnswerDto, QuizListQueryDto, StartSessionDto } from './quiz.dto';
import { scoreEngine, ScoreBand, ScoreQuestion, ScoreResult, ScoreRule } from './score.engine';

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
    @InjectRepository(BizScale)
    private readonly scales: Repository<BizScale>,
    @InjectRepository(BizScaleQuestion)
    private readonly scaleQuestions: Repository<BizScaleQuestion>,
    private readonly dataSource: DataSource,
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

  /** 首页信息流（T-39/T-40/T-63～T-66）：配置化数据由本接口下发，前端不写死 */
  async home() {
    const online = await this.quizzes.find({
      where: { status: 'online' },
      order: { sort: 'ASC' },
    });
    const packs = online.map((p) => ({
      quizId: p.quizId,
      name: p.name,
      kind: p.kind,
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
    return {
      hero: packs[0] ?? null,
      hot: packs.slice(0, 5),
      imagePacks: packs.filter((p) => p.kind === 'fun_image'),
      professional,
      // 今日一签/吸睛标题卡为运营配置项，MVP 由 pack 派生，后续可接内容中台
      dailySign: packs[0] ?? null,
      highlightCards: packs.slice(0, 4),
    };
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
    answers[String(dto.no)] = {
      option: dto.option.toUpperCase(),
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
      IMAGE_DIMENSION_LABELS,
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
      dimensions: scored.dimensions as QuizDimension[],
      riskLevel: scored.riskLevel,
      unlockStatus: 'basic',
    });
    await this.results.save(result);

    return {
      interrupt: false,
      ...this.toClientScore(scored, result),
    };
  }

  /** 报告详情（T-15/T-16）：趣味层全开放；专业层 basic 仅概览，完整解读需解锁 */
  async report(reportId: string, principal: AuthPrincipal) {
    const result = await this.results.findOne({ where: { reportId } });
    if (!result) throw new BusinessException(ErrorCode.REPORT_NOT_FOUND, '报告不存在', 404);
    if (result.userId && result.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权查看他人报告', 403);
    }
    const full = result.unlockStatus !== 'basic';
    return {
      reportId: result.reportId,
      quizId: result.quizId,
      level: result.level,
      resultType: result.resultType,
      dimensions: result.dimensions,
      total: result.total,
      totalMax: result.totalMax,
      riskLevel: result.riskLevel,
      unlockStatus: result.unlockStatus,
      unlocked: full,
      // 未解锁时仅回传因子分概览，不回传建议/解读文案
      suggestion: full ? await this.suggestionFor(result) : null,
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
  }> {
    const scale = await this.scales.findOne({ where: { code: quizId } });
    let questions: ScoreQuestion[] = [];
    let rule: ScoreRule = { method: 'sum' };
    let raw: unknown[] = [];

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
      const sc = (pack as unknown as { scoring?: { levels?: ScoreBand[]; per_correct?: number; wrong?: number } } | null)?.scoring;
      rule = {
        method: 'dimension_sum',
        bands: sc?.levels,
        perCorrect: sc?.per_correct ?? 1,
        wrong: sc?.wrong ?? 0,
      };
    }

    return { questions, rule, raw };
  }

  private toClientScore(scored: ScoreResult, result: BizQuizResult) {
    return {
      total: scored.total,
      totalMax: scored.totalMax,
      level: scored.level,
      dimensions: scored.dimensions,
      resultType: scored.resultType,
      riskLevel: scored.riskLevel,
      reportId: result.reportId,
      unlocked: false,
    };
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
