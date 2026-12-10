/**
 * 测试小程序全局会话状态（轻量响应式单例，避免引入 Pinia）。
 * 承载跨页传递的 quizId / sessionId / reportId / scaleId 与答题进度。
 * 服务端权威计分，前端仅缓存展示用数据与当前流程上下文。
 */
import { reactive } from 'vue';
import type {
  QuizItem,
  StartResult,
  ResumeResult,
  ScoreResult,
  ReportDetail,
  QuizKind,
} from '@/api/quiz';

export interface QuizFlowState {
  /** 当前选中的测评（详情/答题/结果共用） */
  current: QuizItem | null;
  /** 当前答题会话 */
  session: StartResult | ResumeResult | null;
  /** 当前报告 ID（提交后写入，解锁/支付/报告页读取） */
  reportId: string | null;
  /** 提交计分结果（结果页读取） */
  score: ScoreResult | null;
  /** 报告详情缓存 */
  report: ReportDetail | null;
  /** 量表引导页 scaleId */
  scaleId: string | null;
  /** 答题中断标记（高风险） */
  interrupted: boolean;
  /** 支付中的订单号 */
  outTradeNo: string | null;
  /** v1.0：本次提交新解锁的勋章 badgeKey（结果页展示即时解锁条） */
  newBadges: string[];
}

const state = reactive<QuizFlowState>({
  current: null,
  session: null,
  reportId: null,
  score: null,
  report: null,
  scaleId: null,
  interrupted: false,
  outTradeNo: null,
  newBadges: [],
});

export const quizStore = {
  state,

  /** 从详情/列表进入：设置当前测评 */
  setCurrent(item: QuizItem): void {
    state.current = item;
    state.session = null;
    state.reportId = null;
    state.score = null;
    state.report = null;
    state.interrupted = false;
    state.newBadges = [];
  },

  /** 按 quizId 设置当前测评（只有 id 时） */
  setCurrentById(quizId: string, kind?: QuizKind): void {
    state.current = {
      quizId,
      name: quizId,
      kind: kind ?? 'fun_text',
      questionCount: 0,
    };
    state.session = null;
    state.reportId = null;
    state.score = null;
    state.report = null;
    state.interrupted = false;
    state.newBadges = [];
  },

  setSession(session: StartResult | ResumeResult): void {
    state.session = session;
  },

  setSubmitted(score: ScoreResult): void {
    state.score = score;
    state.reportId = score.reportId ?? null;
    state.interrupted = !!score.interrupt || score.riskLevel === 'high';
    state.newBadges = score.unlockedBadges ?? [];
  },

  setReport(report: ReportDetail): void {
    state.report = report;
  },

  markInterrupted(): void {
    state.interrupted = true;
  },

  setOutTradeNo(no: string | null): void {
    state.outTradeNo = no;
  },

  /** 答题页决定走哪个页面：文字→T04，图片→T05，量表→T31 */
  playTarget(kind?: QuizKind): string {
    if (kind === 'fun_image') return 'T05';
    if (kind === 'scale') return 'T31';
    return 'T04';
  },

  reset(): void {
    state.current = null;
    state.session = null;
    state.reportId = null;
    state.score = null;
    state.report = null;
    state.scaleId = null;
    state.interrupted = false;
    state.outTradeNo = null;
    state.newBadges = [];
  },
};

export default quizStore;
