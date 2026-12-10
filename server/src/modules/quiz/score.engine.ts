import { QuizDimension } from '../../database/entities/miniapp-quiz.entities';

/** 计分方法：sum 累加（量表）/ dimension_sum 维度累加（图片脑力）/ type_match 类型匹配（趣味短测） */
export type ScoreMethod = 'sum' | 'dimension_sum' | 'type_match';

/** 计分档位（对齐量表 scoringRule.bands 与图片题 scoring.levels） */
export interface ScoreBand {
  min: number;
  max: number;
  label: string;
  suggestion?: string;
  /** 可选动作提示：建议专业评估/尽快就诊等，用于风险分层兜底 */
  action?: string;
}

/** 计分规则输入（服务端权威，绝不下发前端） */
export interface ScoreRule {
  method: ScoreMethod;
  bands?: ScoreBand[];
  /** 高风险题序号（题号 no/seq），命中且得分>0 触发硬中断 */
  riskQuestionSeqs?: number[];
  /** 图片题：答对得分，默认 1 */
  perCorrect?: number;
  /** 图片题：答错得分，默认 0 */
  wrong?: number;
  /** type_match：类型标签映射 { typeValue: 展示名 } */
  typeLabels?: Record<string, string>;
}

/** 待计分题目（从实体归一化，仅含计分所需字段） */
export interface ScoreQuestion {
  no: number;
  type?: 'scenario' | 'likert' | 'image' | 'single' | 'multi';
  dimension?: string | null;
  reverse?: boolean;
  /** 文字题选项 [{label,value,score}]；图片题可空 */
  options?: { label?: string; value?: string; score?: number }[] | null;
  /** 图片题正确答案字母，服务端持有，不下发 */
  correct?: string | null;
}

/** 单题答案（answers[no]） */
export interface ScoreAnswer {
  option?: string;
  score?: number;
  durationMs?: number;
}

/** 统一计分输出 */
export interface ScoreResult {
  total: number;
  totalMax: number;
  level: string | null;
  suggestion: string | null;
  dimensions: QuizDimension[];
  resultType: string | null;
  resultLabel: string | null;
  riskLevel: 'low' | 'medium' | 'high';
  /** 风险题命中标记：true 时立即硬中断，不生成报告 */
  riskHit: boolean;
  riskHitSeq: number | null;
}

const HIGH_RISK_WORDS = ['重度', '中重度', '极高', '危机', '立即', '高危'];
const MEDIUM_RISK_WORDS = ['中度', '建议专业评估', '建议就诊'];

/**
 * 统一计分引擎（技术方案 §6.3）。前端不持有规则与答案，计分/判分/风险判定全部在此完成。
 * 纯函数、无副作用，便于单测覆盖。
 */
export class ScoreEngine {
  score(
    rule: ScoreRule,
    questions: ScoreQuestion[],
    answers: Record<string, ScoreAnswer>,
    dimensionLabels?: Record<string, string>,
  ): ScoreResult {
    switch (rule.method) {
      case 'dimension_sum':
        return this.dimensionSum(rule, questions, answers, dimensionLabels);
      case 'type_match':
        return this.typeMatch(rule, questions, answers);
      case 'sum':
      default:
        return this.sum(rule, questions, answers, dimensionLabels);
    }
  }

  /** 累加计分：PHQ-9 / GAD-7 / PSS-10 / K10 等自陈量表 */
  private sum(
    rule: ScoreRule,
    questions: ScoreQuestion[],
    answers: Record<string, ScoreAnswer>,
    dimensionLabels?: Record<string, string>,
  ): ScoreResult {
    const riskSeqs = new Set(rule.riskQuestionSeqs ?? []);
    let total = 0;
    let totalMax = 0;
    const dimensionScores: Record<string, number> = {};
    const dimensionMax: Record<string, number> = {};
    let riskHit = false;
    let riskHitSeq: number | null = null;

    for (const q of questions) {
      const options = q.options ?? [];
      const maxScore = options.reduce((m, o) => Math.max(m, o.score ?? 0), 0);
      totalMax += maxScore;
      const answer = answers[String(q.no)];
      const picked = options.find((o) => (o.value ?? o.label) === answer?.option);
      const raw = picked?.score ?? answer?.score ?? 0;
      const value = q.reverse ? Math.max(0, maxScore - raw) : raw;
      total += value;
      if (q.dimension) {
        dimensionScores[q.dimension] = (dimensionScores[q.dimension] ?? 0) + value;
        dimensionMax[q.dimension] = (dimensionMax[q.dimension] ?? 0) + maxScore;
      }
      // 逐题实时风险：风险题命中且得分>0
      if (riskSeqs.has(q.no) && value > 0 && !riskHit) {
        riskHit = true;
        riskHitSeq = q.no;
      }
    }

    const band = this.pickBand(rule.bands, total);
    const text = `${band?.label ?? ''}${band?.suggestion ?? ''}${band?.action ?? ''}`;
    const riskLevel = this.resolveRisk(riskHit, text);

    return {
      total,
      totalMax,
      level: band?.label ?? null,
      suggestion: band?.suggestion ?? band?.action ?? null,
      dimensions: Object.entries(dimensionScores).map(([key, score]) => ({
        key,
        label: dimensionLabels?.[key] ?? key,
        score,
        max: dimensionMax[key],
      })),
      resultType: null,
      resultLabel: null,
      riskLevel,
      riskHit,
      riskHitSeq,
    };
  }

  /** 维度累加：图片脑力测，按答对数/维度统计，正确答案仅服务端比对 */
  private dimensionSum(
    rule: ScoreRule,
    questions: ScoreQuestion[],
    answers: Record<string, ScoreAnswer>,
    dimensionLabels?: Record<string, string>,
  ): ScoreResult {
    const perCorrect = rule.perCorrect ?? 1;
    const wrong = rule.wrong ?? 0;
    const dimensionScores: Record<string, number> = {};
    let total = 0;

    for (const q of questions) {
      const answer = answers[String(q.no)];
      const correct = answer?.option != null && answer.option === q.correct;
      const value = correct ? perCorrect : wrong;
      total += value;
      if (q.dimension) {
        dimensionScores[q.dimension] = (dimensionScores[q.dimension] ?? 0) + value;
      }
    }

    const totalMax = questions.length * perCorrect;
    const ratio = totalMax > 0 ? total / totalMax : 0;
    // 图片题 levels 用比例区间（0~1），band 用分值区间，二者兼容：按 ratio 优先匹配
    const band = this.pickRatioBand(rule.bands, ratio) ?? this.pickBand(rule.bands, total);
    const label = band?.label ?? null;

    return {
      total,
      totalMax,
      level: label,
      suggestion: band?.suggestion ?? null,
      dimensions: Object.entries(dimensionScores).map(([key, score]) => ({
        key,
        label: dimensionLabels?.[key] ?? key,
        score,
        max: questions.filter((q) => q.dimension === key).length * perCorrect,
      })),
      resultType: null,
      resultLabel: label,
      riskLevel: 'low',
      riskHit: false,
      riskHitSeq: null,
    };
  }

  /** 类型匹配：趣味性格/情绪短测，选项 value 映射到结果类型，取命中最多者 */
  private typeMatch(rule: ScoreRule, questions: ScoreQuestion[], answers: Record<string, ScoreAnswer>): ScoreResult {
    const counts: Record<string, number> = {};
    for (const q of questions) {
      const answer = answers[String(q.no)];
      if (!answer?.option) continue;
      const value = answer.option;
      counts[value] = (counts[value] ?? 0) + 1;
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const resultType = sorted[0]?.[0] ?? null;
    const resultLabel = resultType ? (rule.typeLabels?.[resultType] ?? resultType) : null;

    return {
      total: sorted[0]?.[1] ?? 0,
      totalMax: questions.length,
      level: null,
      suggestion: null,
      dimensions: [],
      resultType,
      resultLabel,
      riskLevel: 'low',
      riskHit: false,
      riskHitSeq: null,
    };
  }

  private pickBand(bands: ScoreBand[] | undefined, score: number): ScoreBand | null {
    if (!bands?.length) return null;
    return bands.find((b) => score >= b.min && score <= b.max) ?? bands[bands.length - 1];
  }

  /** 比例档位：仅当 band 区间落在 0~1 时按 ratio 匹配（图片题 scoring.levels） */
  private pickRatioBand(bands: ScoreBand[] | undefined, ratio: number): ScoreBand | null {
    if (!bands?.length) return null;
    const isRatio = bands.every((b) => b.min >= 0 && b.max <= 1.01);
    if (!isRatio) return null;
    return bands.find((b) => ratio >= b.min && ratio < b.max) ?? bands[bands.length - 1];
  }

  private resolveRisk(riskHit: boolean, bandText: string): 'low' | 'medium' | 'high' {
    if (riskHit) return 'high';
    if (HIGH_RISK_WORDS.some((w) => bandText.includes(w))) return 'high';
    if (MEDIUM_RISK_WORDS.some((w) => bandText.includes(w))) return 'medium';
    return 'low';
  }
}

/** 单例：无状态，可安全复用 */
export const scoreEngine = new ScoreEngine();
