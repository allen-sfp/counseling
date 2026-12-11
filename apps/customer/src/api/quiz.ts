/**
 * 测试小程序 API 封装（产品设计 v1.4 / 技术方案 §7.2）。
 * 后端 /api/q/* 测评核心 + /api/g/payments/* 报告买断（当前 mock_wechat）。
 * 所有金额、计分、额度、解锁状态以服务端为准，前端只做展示与交互。
 */
import { request } from './http';

/**
 * mock 奖励回执：后端校验 ^(ad|share)_[a-z0-9]{6,}$，
 * 激励视频用 ad_ 前缀，分享用 share_ 前缀（不要用 video_，否则后端判 400）。
 * 真实环境应替换为微信激励视频/分享回调下发的验签凭证。
 */
export function mockRewardReceipt(type: 'video' | 'share' = 'video'): string {
  const prefix = type === 'video' ? 'ad' : 'share';
  const rand = Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}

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

/** v0.6：趣味分类（含归属题目） */
export interface FunCategory {
  code: string;
  name: string;
  emoji: string;
  color: string;
  quizzes: QuizItem[];
}

/** v0.6：专业量表人群卡片 */
export interface AudienceGroup {
  name: string;
  label: string;
  stage: string;
  icon: string;
  desc: string;
  color: string;
  tint: string;
  note: string;
  primaryCount: number;
  scales: (QuizItem & { primary: boolean })[];
}

/** v0.6.5：首页「想测什么」格子，后端已附上主推测评详情 */
export interface WantToTestItem {
  name: string;
  icon: string;
  color: string;
  ink: string;
  target: string;
  quizId: string;
  kind: QuizKind;
  /** 后端按 quizId 解析出的完整测评；解析失败为 null */
  quiz: QuizItem | null;
}

/** v0.7.5 每日一问：首页入口条用的今日题摘要 */
export interface DailyToday {
  questionId: string;
  date: string;
  dayNo: number;
  tag: string;
  q: string;
  options: string[];
  guideQuizId: string;
}

/** v0.7.5 每日一问详情（独立页 T33） */
export interface DailyDetail extends Omit<DailyToday, 'options'> {
  options: { label: string; echo?: string }[];
  answeredToday: boolean;
  myOptionIndex: number | null;
  echo: string | null;
  streak: number;
}

/** v0.7.5 打卡结果 */
export interface DailyCheckinResult {
  checkinId: string;
  date: string;
  questionId: string;
  optionIndex: number;
  echo: string | null;
  streak: number;
  duplicate: boolean;
  /** v1.0：本次解锁勋章 badgeKey（如连续7天达成） */
  unlockedBadges?: string[];
}

/** v0.8.0 情绪日记条目 */
export interface JournalEntry {
  journalId: string;
  date: string;
  emotion: string;
  intensity: number;
  content: string;
  tags: string[];
}

/** v0.8.0 情绪日记今日数据（含内嵌的每日一问） */
export interface JournalToday {
  date: string;
  journal: JournalEntry | null;
  streak: number;
  daily: DailyDetail;
}

/** v0.8.0 保存日记结果（命中危机词时 blocked=true，不写入正文） */
export interface JournalSaveResult {
  blocked: boolean;
  crisis: boolean;
  message?: string;
  hotline?: string;
  journal?: JournalEntry;
  /** v1.0：本次解锁勋章 badgeKey（如累计7篇） */
  unlockedBadges?: string[];
}

/** v0.8.0 情绪洞察（只描述，不诊断） */
export interface JournalInsight {
  days: number;
  total: number;
  distribution: { emotion: string; count: number }[];
  topTags: { tag: string; count: number }[];
}

export interface HomeData {
  // v0.6 字段
  wantToTest?: WantToTestItem[];
  /** v0.7.5 今日一问（首页只显示题干，答题进 T33） */
  daily?: DailyToday;
  dailyQuestions?: { q: string; a: string[] }[];
  funCategories?: FunCategory[];
  funQuizzes?: QuizItem[];
  audiences?: AudienceGroup[];
  /** @deprecated 原型期硬编码演示数据，与真实目录不一致；首页改用 catalogApi.counselors() */
  counselors?: { name: string; title: string; tags: string[]; serve: number; rate: string; price: number; color: string }[];
  // 旧字段（兼容历史页面）
  hero: QuizItem | null;
  hot: QuizItem[];
  imagePacks: QuizItem[];
  professional: QuizItem[];
  dailySign: QuizItem | null;
  highlightCards: QuizItem[];
}

/** v0.6 分类页数据 */
export interface CatalogData {
  funCategories: FunCategory[];
  funQuizzes: QuizItem[];
  audiences: AudienceGroup[];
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
  /** v0.7.20：干净测评名，用于覆盖 URL 编码串标题 */
  name: string;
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

/** v0.7.12 趣味测评类型解读（服务端按 resultType 下发） */
export interface FunTypeReading {
  label: string;
  tagline: string;
  summary: string;
  traits: string[];
  strengths: string[];
  tips: string[];
  /** v1.0 结果卡主视觉 */
  emoji?: string;
  themeColor?: string;
  coverPrompt?: string;
}

/** v1.2 专业量表三段式结构化解读 */
export interface ScaleLevelReading {
  /** 现状解读：这个结果可能意味着什么 */
  situation: string;
  /** 可操作建议：当下能自己做的事 */
  advice: string[];
  /** 求助提示：什么情况下建议找专业人士；低风险档为空串 */
  support: string;
}

// ---------------- v1.0 好友互测 / 换位思考 / 图鉴 ----------------
export type PairingMode = 'type_match' | 'perspective';

export interface PairingQuestion {
  no: number;
  type: 'scenario' | 'likert';
  dimension?: string | null;
  text?: string;
  options: { label?: string; value?: string }[];
}

export interface PairingDetail {
  token: string;
  quizId: string;
  mode: PairingMode;
  name: string;
  questionCount: number;
  dimensionLabels: Record<string, string> | null;
  questions: PairingQuestion[];
  disclaimer: string;
}

export interface PairingAnswerResult {
  interrupt: boolean;
  level?: 'high';
  message?: string;
  role?: 'self' | 'partner';
  resultType?: string | null;
  resultLabel?: string | null;
  dimensions?: { key: string; label: string; score: number; max?: number }[];
  reading?: FunTypeReading | null;
  bothDone?: boolean;
  reportId?: string | null;
  needClaim?: boolean;
  /** v1.0：本次解锁勋章 badgeKey（双方答完时才有） */
  unlockedBadges?: string[];
}

export interface RadarDim {
  key: string;
  label: string;
  self: number;
  partner: number;
  max: number;
}

export interface RadarDiff {
  key: string;
  label: string;
  self: number;
  partner: number;
  diff: number;
  scene: string;
  copy: string;
}

export interface PairingReport {
  reportId: string;
  mode: PairingMode;
  comparison: {
    selfType?: string;
    partnerType?: string;
    selfLabel?: string;
    partnerLabel?: string;
    selfReading?: FunTypeReading | null;
    partnerReading?: FunTypeReading | null;
    reading?: string | null;
  } | null;
  radar: {
    dimensions: RadarDim[];
    diffs: RadarDiff[];
    maxDiffCopy: string;
    minDiffCopy: string;
  } | null;
  disclaimer: string;
}

export interface BadgeItem {
  badgeKey: string;
  name: string;
  emoji: string | null;
  category: string | null;
  description: string | null;
  needCount: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface BadgeData {
  items: BadgeItem[];
  unlocked: number;
  total: number;
}

export interface ScoreResult {
  interrupt?: boolean;
  total: number;
  totalMax: number;
  /** 计分方法：sum 量表 / type_match 趣味类型 / dimension_sum 图片题 */
  method?: 'sum' | 'type_match' | 'dimension_sum';
  /** 仅趣味题：类型匹配度百分比；量表为 null */
  matchPercent?: number | null;
  /** 仅趣味题：类型解读 */
  reading?: FunTypeReading | null;
  level: string;
  dimensions: { key: string; label: string; score: number; max?: number }[];
  resultType?: string | null;
  resultLabel?: string | null;
  /** 量表档位建议（结论段） */
  suggestion?: string | null;
  riskLevel: 'low' | 'medium' | 'high' | null;
  reportId: string | null;
  unlocked: boolean;
  /** v1.0：本次提交新解锁的勋章 badgeKey 列表（可为空） */
  unlockedBadges?: string[];
  /** v1.2：专业量表结构化解读（仅量表 method=sum 时下发） */
  scaleReading?: ScaleLevelReading | null;
}

/** v0.6.6 最近测评列表项（后端按当前用户从库里查） */
export interface MyReportItem {
  reportId: string;
  quizId: string;
  quizName: string;
  kind: QuizKind;
  level: string | null;
  resultLabel: string | null;
  createdAt: string;
}

export interface ReportDetail {
  reportId: string;
  quizId: string;
  level: string;
  resultType: string | null;
  resultLabel?: string | null;
  dimensions: { key: string; label: string; score: number; max?: number }[] | null;
  total: number | null;
  totalMax: number | null;
  /** 计分方法（同 ScoreResult） */
  method?: 'sum' | 'type_match' | 'dimension_sum';
  matchPercent?: number | null;
  reading?: FunTypeReading | null;
  riskLevel: 'low' | 'medium' | 'high' | null;
  unlockStatus: 'basic' | 'quota' | 'paid';
  unlocked: boolean;
  suggestion: string | null;
  /** v1.2：专业量表结构化解读（仅量表 method=sum 时下发） */
  scaleReading?: ScaleLevelReading | null;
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

  /** v0.6 分类页：趣味8分类 + 专业5人群（公开） */
  catalog: () => request<CatalogData>({ url: '/q/catalog', auth: false }),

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

  /** v0.7.5 今日一问详情（题目+打卡态+连续天数，需登录） */
  daily: () => request<DailyDetail>({ url: '/q/daily' }),

  /** v0.7.5 每日一问打卡（幂等） */
  dailyCheckin: (questionId: string, optionIndex: number) =>
    request<DailyCheckinResult>({
      url: '/q/daily/checkin',
      method: 'POST',
      data: { questionId, optionIndex },
    }),

  /** v0.8.0 情绪日记今日数据（日记+每日一问合并） */
  journalToday: () => request<JournalToday>({ url: '/q/journal/today' }),

  /** v0.8.0 保存今日情绪日记（命中危机词走 G-23） */
  journalSave: (data: { emotion: string; intensity: number; content?: string; tags?: string[] }) =>
    request<JournalSaveResult>({ url: '/q/journal/save', method: 'POST', data }),

  /** v0.8.0 情绪日记历史 */
  journalHistory: (days = 30) =>
    request<{ items: JournalEntry[] }>({ url: '/q/journal/history', data: { days } }),

  /** v0.8.0 情绪洞察（近 N 天分布） */
  journalInsight: (days = 7) =>
    request<JournalInsight>({ url: '/q/journal/insight', data: { days } }),

  /** v0.6.6 最近测评列表（当前用户真实历史，需登录） */
  myReports: (limit = 20) =>
    request<{ items: MyReportItem[]; total: number }>({
      url: '/q/reports',
      data: { limit },
    }),

  /** T-15/T-16 报告详情（未解锁仅概览） */
  report: (reportId: string) => request<ReportDetail>({ url: `/q/reports/${reportId}` }),

  /** v1.0 P-01 发起互测 */
  pairingCreate: (quizId: string, mode: PairingMode) =>
    request<{ pairingId: string; token: string; mode: PairingMode; quizId: string; sharePath: string; disclaimer: string }>({
      url: '/q/pairing/create',
      method: 'POST',
      data: { quizId, mode },
    }),

  /** v1.0 P-02 游客拉题（无需登录） */
  pairingDetail: (token: string) =>
    request<PairingDetail>({ url: '/q/pairing/detail', data: { token }, auth: false }),

  /** v1.0 P-02 提交互测答案（游客可答） */
  pairingAnswer: (data: { token: string; role: 'self' | 'partner'; answers: Record<string, string>; deviceId?: string }) =>
    request<PairingAnswerResult>({ url: '/q/pairing/answer', method: 'POST', data, auth: false }),

  /** v1.0 P-03 登录后归属答案 */
  pairingClaim: (data: { token: string; role: 'self' | 'partner'; deviceId?: string }) =>
    request<{ claimed: boolean; role: string; unlockedBadges?: string[] }>({ url: '/q/pairing/claim', method: 'POST', data }),

  /** v1.0 P-04 对比报告（双方可见） */
  pairingReport: (reportId: string) =>
    request<PairingReport>({ url: `/q/pairing/report/${reportId}` }),

  /** v1.0 B-02 图鉴列表 */
  badges: () => request<BadgeData>({ url: '/q/badges' }),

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
