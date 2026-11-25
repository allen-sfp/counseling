/**
 * 测试小程序 API 封装（产品设计 v1.4 / 技术方案 §7.2）。
 * 后端 /api/q/* 测评核心 + /api/g/payments/* 报告买断（当前 mock_wechat）。
 * 所有金额、计分、额度、解锁状态以服务端为准，前端只做展示与交互。
 */
import { request } from './http';

// ---------------- 类型 ----------------

export type QuizKind = 'fun_text' | 'fun_image' | 'scale';

export interface QuizItem {
  quizId: string;
  name: string;
  kind: QuizKind;
  category?: string | null;
  coverUrl?: string | null;
  metric?: string | null;
  description?: string | null;
  questionCount: number;
  estimatedMinutes?: number;
  durationMin?: number;
  testedCount?: number;
  isPaid?: boolean;
}

export interface HomeData {
  hero: QuizItem | null;
  hot: QuizItem[];
  imagePacks: QuizItem[];
  professional: QuizItem[];
  dailySign: QuizItem | null;
  highlightCards: QuizItem[];
}

export interface PublicQuestion {
  no: number;
  type: 'scenario' | 'likert' | 'image';
  dimension?: string | null;
  text?: string;
  stemImage?: string;
  optionImages?: string[];
  options?: { label?: string; value?: string }[];
}

export interface StartResult {
  sessionId: string;
  quizId: string;
  kind: QuizKind;
  name: string;
  questions: PublicQuestion[];
  total: number;
}

export interface ResumeResult {
  sessionId: string;
  quizId: string;
  kind: QuizKind;
  status: string;
  currentNo: number;
  answers: Record<string, { option: string; durationMs?: number }>;
  questions: PublicQuestion[];
}

export interface AnswerResult {
  interrupt: boolean;
  level?: 'medium' | 'high';
  message?: string;
  no?: number;
  currentNo?: number;
  total?: number;
  finished?: boolean;
}

export interface ScoreResult {
  interrupt?: boolean;
  total: number;
  totalMax: number;
  level: string;
  dimensions: { key: string; label: string; score: number; max?: number }[];
  resultType?: string | null;
  riskLevel: 'low' | 'medium' | 'high' | null;
  reportId: string | null;
  unlocked: boolean;
}

export interface ReportDetail {
  reportId: string;
  quizId: string;
  level: string;
  resultType: string | null;
  dimensions: { key: string; label: string; score: number; max?: number }[] | null;
  total: number | null;
  totalMax: number | null;
  riskLevel: 'low' | 'medium' | 'high' | null;
  unlockStatus: 'basic' | 'quota' | 'paid';
  unlocked: boolean;
  suggestion: string | null;
  disclaimer: string;
}

export interface GuideSection {
  no: number;
  key: 'intro' | 'theory' | 'notice';
  title?: string;
  paragraphs?: string[];
}

export interface GuideDetail {
  scaleId: string;
  code: string;
  name: string;
  description: string | null;
  questionCount: number;
  durationMin: number;
  timeframe: string | null;
  source: string | null;
  copyright: string | null;
  commercialUse: string;
  sections: GuideSection[];
  bands: { label: string }[];
  disclaimer: string;
  freeToAnswer: boolean;
  unlockRequired: boolean;
}

export interface QuotaData {
  total: number;
  used: number;
  remain: number;
  weekKey: string;
  rewardUsed: number;
  dailyRewardCap: number;
}

// ---------------- API ----------------

export const quizApi = {
  /** T-39~T-40/T-63~T-66 首页信息流（公开） */
  home: () => request<HomeData>({ url: '/q/home', auth: false }),

  /** T-02/T-28/T-31 测试列表（公开） */
  list: (params: { category?: string; kind?: QuizKind; ab?: 'A' | 'B' } = {}) =>
    request<{ items: QuizItem[]; total: number }>({
      url: '/q/quizzes',
      auth: false,
      data: params,
    }),

  /** T-67/T-68 量表引导页三段（公开） */
  guide: (scaleId: string) =>
    request<GuideDetail>({ url: `/q/scales/${scaleId}/guide`, auth: false }),

  /** T-07/T-11 创建答题会话 */
  start: (quizId: string) =>
    request<StartResult>({ url: '/q/sessions', method: 'POST', data: { quizId } }),

  /** T-10 断点续答 */
  resume: (sessionId: string) =>
    request<ResumeResult>({ url: `/q/sessions/${sessionId}` }),

  /** T-09/T-27 单题作答（风险题实时中断） */
  answer: (sessionId: string, no: number, option: string, durationMs = 0) =>
    request<AnswerResult>({
      url: `/q/sessions/${sessionId}/answers`,
      method: 'POST',
      data: { no, option, durationMs },
    }),

  /** T-13~T-16 提交计分生成报告 */
  submit: (sessionId: string) =>
    request<ScoreResult>({
      url: `/q/sessions/${sessionId}/submit`,
      method: 'POST',
      data: {},
    }),

  /** T-15/T-16 报告详情（未解锁仅概览） */
  report: (reportId: string) => request<ReportDetail>({ url: `/q/reports/${reportId}` }),

  /** T-54 查询本周额度 */
  quota: () => request<QuotaData>({ url: '/q/quota' }),

  /** T-50 用额度解锁报告（幂等） */
  unlockByQuota: (reportId: string) =>
    request<{ unlocked: boolean; remain: number; idempotent: boolean; weekKey?: string }>({
      url: '/q/quota/unlock',
      method: 'POST',
      data: { reportId },
    }),

  /** T-51 看视频/分享补额度 */
  rewardQuota: (receipt: string, type: 'video' | 'share') =>
    request<{ rewardUsed: number; remain: number; weekKey: string }>({
      url: '/q/quota/reward',
      method: 'POST',
      data: { receipt, type },
    }),
};
