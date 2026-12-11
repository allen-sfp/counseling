import { request } from './http';

// ---------------- 通用 ----------------

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

type Dict = Record<string, unknown>;

const clean = (params: Dict): Dict =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''));

// ---------------- 类型 ----------------

export interface Sku {
  skuId: string;
  code: string;
  name: string;
  type: 'assessment' | 'service' | 'membership' | 'goods';
  level: string;
  priceCent: number;
  originalPriceCent: number | null;
  description: string | null;
  sort: number;
}

export interface CounselorCard {
  counselorId: string;
  realName: string;
  avatarUrl: string | null;
  title: string | null;
  style: string | null;
  years: number;
  tags: string[] | null;
  rating: number;
  orderCount: number;
  intro: string | null;
  /** 对接二维码：后端仅在总开关+已授权+已配置时下发，否则 null */
  contactQrUrl: string | null;
}

export interface Offering {
  offeringId: string;
  counselorId: string;
  title: string;
  type: 'single' | 'package' | 'text';
  durationMin: number;
  priceCent: number;
  originalPriceCent: number | null;
  description: string | null;
  coverUrl: string | null;
  tags: string[] | null;
  salesCount: number;
}

export interface Slot {
  slotId: string;
  counselorId: string;
  startAt: string;
  endAt: string;
  durationMin: number;
  mode: 'video' | 'voice' | 'text';
  capacity: number;
  booked: number;
  status: 'open' | 'closed' | 'full';
}

export interface Appointment {
  appointmentId: string;
  orderId: string | null;
  slotId: string;
  counselorId: string;
  startAt: string;
  endAt: string;
  mode: 'video' | 'voice' | 'text';
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show' | 'canceled' | 'expired';
  cancelReason: string | null;
  roomId: string | null;
  counselorName?: string | null;
  counselorAvatarUrl?: string | null;
  counselorTitle?: string | null;
}

export interface Order {
  orderId: string;
  orderNo: string;
  userId: string;
  counselorId: string | null;
  skuId: string;
  skuType: 'assessment' | 'service' | 'membership' | 'goods';
  title: string;
  amountCent: number;
  discountCent: number;
  payAmountCent: number;
  status: 'pending_payment' | 'paid' | 'fulfilled' | 'refunding' | 'refunded' | 'cancelled' | 'closed';
  refunding?: boolean;
  refType: string | null;
  refId: string | null;
  expireAt: string | null;
  paidAt: string | null;
  fulfilledAt: string | null;
  createdAt: string;
}

export interface Payment {
  paymentId: string;
  provider: string;
  outTradeNo: string;
  transactionId: string | null;
  amountCent: number;
  status: 'pending' | 'success' | 'failed' | 'refunded';
  paidAt: string | null;
  createdAt: string;
}

export interface Refund {
  refundId: string;
  refundNo: string;
  orderId: string;
  amountCent: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'processing' | 'success' | 'failed' | 'manual';
  reviewRemark: string | null;
  refundedAt: string | null;
  createdAt: string;
}

export interface OrderDetail extends Order {
  payments: Payment[];
  refunds: Refund[];
}

export type ScaleCategory = 'emotion' | 'stress' | 'relationship' | 'career' | string;

export interface Scale {
  scaleId: string;
  code: string;
  name: string;
  category: ScaleCategory;
  description: string | null;
  questionCount: number;
  durationMin: number;
  priceCent: number;
  isPaid: boolean;
  status: string;
}

export interface ScaleQuestion {
  questionId: string;
  seq: number;
  title: string;
  type: 'single' | 'multi';
  options: { label: string; value: string }[];
  required: boolean;
}

export interface ScaleDetail {
  scale: Scale;
  questions: ScaleQuestion[];
}

export interface Assessment {
  assessmentId: string;
  scaleId: string;
  userId: string;
  profileId: string | null;
  counselorId: string | null;
  status: 'draft' | 'submitted' | 'scored' | 'interrupted';
  score: number | null;
  dimensions: Record<string, number> | null;
  band: string | null;
  riskFlag: 'none' | 'low' | 'high';
  riskHitWord: string | null;
  draftExpireAt: string | null;
  submittedAt: string | null;
  durationSec: number | null;
  unlocked: boolean;
  createdAt: string;
}

export interface Report {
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
  interpretedAt: string | null;
  shareToken: string | null;
  createdAt: string;
}

export interface SharedReport {
  summary: string;
  bands: { label: string; score: number }[] | null;
  riskLevel: string;
  createdAt: string;
}

export interface ImSession {
  sessionId: string;
  counselorId: string;
  clientUserId: string;
  orderId: string | null;
  lastMessageAt: string | null;
  unreadCounselor: number;
  unreadClient: number;
  status: 'active' | 'closed';
  counselorName?: string | null;
  counselorAvatarUrl?: string | null;
  lastMessage?: string | null;
}

export interface ImMessage {
  messageId: string;
  sessionId: string;
  senderId: string;
  senderRole: 'client' | 'counselor' | 'system';
  type: 'text' | 'image' | 'system';
  content: string;
  riskFlag: { level: string; hits: string[] } | null;
  readAt: string | null;
  createdAt: string;
}

export interface Notification {
  notificationId: string;
  type: string;
  title: string;
  content: string;
  refType: string | null;
  refId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface LearningClass {
  classId: string;
  title: string;
  description: string | null;
  coverUrl: string | null;
  counselorId: string | null;
  startAt: string | null;
  endAt: string | null;
  status: string;
  contentCount: number;
  completedCount: number;
  percent: number;
}

export interface LearningProgress {
  progressId: string;
  contentId: string;
  classId: string | null;
  positionSec: number;
  percent: number;
  completedAt: string | null;
  lastAt: string;
}

export interface ContentSummary {
  contentId: string;
  classId: string | null;
  title: string;
  type: 'article' | 'audio' | 'video';
  mediaUrl: string | null;
  durationSec: number;
  publishedAt: string | null;
  viewCount: number;
}

export interface ContentDetail extends ContentSummary {
  body: string | null;
  progress: LearningProgress | null;
}

export interface ClassDetail {
  class: LearningClass;
  contents: Array<ContentSummary & { progress: LearningProgress | null }>;
}

export interface Offer {
  code: string;
  name: string;
  type: string;
  rules: { discountCent?: number; discountRate?: number; minAmountCent?: number };
  startAt: string | null;
  endAt: string | null;
}

// ---------------- C 端接口 ----------------

export const catalogApi = {
  counselors: () => request<CounselorCard[]>({ url: '/c/counselors', auth: false }),
  services: (params: Dict = {}) =>
    request<Paged<Offering>>({ url: '/c/services', auth: false, data: clean(params) }),
  skus: () => request<Sku[]>({ url: '/c/skus', auth: false }),
};

export const orderApi = {
  list: (params: Dict = {}) => request<Paged<Order>>({ url: '/c/orders', data: clean(params) }),
  create: (data: { skuId?: string; offeringId?: string; reportId?: string; marketingCode?: string; idempotencyKey: string }) =>
    request<Order>({ url: '/c/orders', method: 'POST', data }),
  detail: (orderId: string) => request<OrderDetail>({ url: `/c/orders/${orderId}` }),
  pay: (orderId: string) =>
    request<{ paymentId: string; outTradeNo: string; amountCent: number; provider: string; payParams: Record<string, string> }>({
      url: `/c/orders/${orderId}/pay`,
      method: 'POST',
    }),
  cancel: (orderId: string) => request<Order>({ url: `/c/orders/${orderId}/cancel`, method: 'POST' }),
  refund: (orderId: string, reason: string) =>
    request<Refund>({ url: `/c/orders/${orderId}/refund`, method: 'POST', data: { reason } }),
  /** 演示环境模拟微信支付回调（正式环境由微信服务器调用） */
  mockPay: (payload: { outTradeNo: string; amountCent: number; transactionId?: string }) =>
    request<{ received: boolean }>({
      url: '/g/pay/callback',
      method: 'POST',
      auth: false,
      data: { ...payload, success: true, raw: { mock: true } },
    }),
};

export const scheduleApi = {
  slots: (counselorId: string, params: Dict = {}) =>
    request<Slot[]>({ url: '/c/slots', auth: false, data: clean({ counselorId, ...params }) }),
  myAppointments: () => request<Appointment[]>({ url: '/c/appointments' }),
  book: (slotId: string, idempotencyKey: string) =>
    request<{ appointment: Appointment; orderId: string; payAmountCent: number; duplicated: boolean }>({
      url: '/c/appointments',
      method: 'POST',
      data: { slotId, idempotencyKey },
    }),
  cancel: (appointmentId: string, reason: string) =>
    request<Appointment>({ url: `/c/appointments/${appointmentId}/cancel`, method: 'POST', data: { reason } }),
};

export const assessmentApi = {
  scales: (params: Dict = {}) => request<Paged<Scale>>({ url: '/c/scales', auth: false, data: clean(params) }),
  scaleDetail: (scaleId: string) => request<ScaleDetail>({ url: `/c/scales/${scaleId}`, auth: false }),
  start: (scaleId: string) => request<Assessment>({ url: '/c/assessments', method: 'POST', data: { scaleId } }),
  saveDraft: (assessmentId: string, answers: Dict, durationSec?: number) =>
    request<Assessment>({
      url: `/c/assessments/${assessmentId}/draft`,
      method: 'PUT',
      data: { answers, ...(durationSec !== undefined ? { durationSec } : {}) },
    }),
  submit: (assessmentId: string, answers: Dict, durationSec?: number) =>
    request<{ assessment: Assessment; reportId: string | null; interrupted: boolean }>({
      url: `/c/assessments/${assessmentId}/submit`,
      method: 'POST',
      data: { answers, ...(durationSec !== undefined ? { durationSec } : {}) },
    }),
  mine: () => request<Assessment[]>({ url: '/c/assessments' }),
  openAssignment: (token: string) =>
    request<{ assessmentId: string; scaleId: string; scaleName: string }>({
      url: `/c/assessments/assignments/${token}`,
      method: 'POST',
    }),
  reports: () => request<Report[]>({ url: '/c/reports' }),
  reportDetail: (reportId: string) => request<Report>({ url: `/c/reports/${reportId}` }),
  share: (reportId: string) => request<{ token: string }>({ url: `/c/reports/${reportId}/share`, method: 'POST' }),
  shared: (token: string) => request<SharedReport>({ url: `/g/reports/share/${token}`, auth: false }),
};

export const learningApi = {
  classes: () => request<LearningClass[]>({ url: '/c/learning/classes' }),
  classDetail: (classId: string) => request<ClassDetail>({ url: `/c/learning/classes/${classId}` }),
  feed: (params: Dict = {}) => request<Paged<ContentSummary>>({ url: '/c/learning/contents', data: clean(params) }),
  contentDetail: (contentId: string) => request<ContentDetail>({ url: `/c/learning/contents/${contentId}` }),
  saveProgress: (contentId: string, positionSec: number, percent: number) =>
    request<LearningProgress>({
      url: `/c/learning/contents/${contentId}/progress`,
      method: 'POST',
      silent: true,
      data: { positionSec, percent },
    }),
  mine: () => request<Array<{ progress: LearningProgress; content: ContentSummary | null }>>({
    url: '/c/learning/my',
  }),
};

export const imApi = {
  sessions: () => request<ImSession[]>({ url: '/c/im/sessions' }),
  open: (counselorId: string, orderId?: string) =>
    request<ImSession>({ url: '/c/im/sessions', method: 'POST', data: { counselorId, ...(orderId ? { orderId } : {}) } }),
  unread: () => request<{ count: number }>({ url: '/c/im/unread-count' }),
  messages: (sessionId: string, before?: string) =>
    request<{ items: ImMessage[]; hasMore: boolean }>({
      url: `/c/im/sessions/${sessionId}/messages`,
      data: clean({ before, limit: 30 }),
    }),
  send: (sessionId: string, content: string) =>
    request<ImMessage & { crisisNotice?: string | null }>({
      url: `/c/im/sessions/${sessionId}/messages`,
      method: 'POST',
      data: { content, type: 'text' },
    }),
  read: (sessionId: string) => request<{ ok: true }>({ url: `/c/im/sessions/${sessionId}/read`, method: 'POST' }),
};

/**
 * C 端通知中心不展示的通知类型：AI 风险转接属于后台留档（风险事件 + 审计），
 * 由运营和咨询师跟进，不在用户侧以通知形式反复提醒。
 */
export const HIDDEN_NOTIFICATION_TYPES = 'ai_handoff';

/** excludeTypes 直接拼进 query，uni.request 与云托管 callContainer 两种通道都能可靠传递 */
const NOTIFICATION_EXCLUDE_QUERY = `excludeTypes=${encodeURIComponent(HIDDEN_NOTIFICATION_TYPES)}`;

export const notificationApi = {
  list: (params: Dict = {}) => {
    const qs = [NOTIFICATION_EXCLUDE_QUERY];
    if (params.page) qs.push(`page=${params.page}`);
    if (params.pageSize) qs.push(`pageSize=${params.pageSize}`);
    if (params.unreadOnly) qs.push('unreadOnly=true');
    return request<Paged<Notification>>({ url: `/g/notifications?${qs.join('&')}` });
  },
  unread: () =>
    request<{ count: number }>({
      url: `/g/notifications/unread-count?${NOTIFICATION_EXCLUDE_QUERY}`,
    }),
  readAll: () => request<{ success: boolean }>({ url: '/g/notifications/read-all', method: 'POST' }),
  read: (notificationId: string) =>
    request<{ success: boolean }>({ url: `/g/notifications/${notificationId}/read`, method: 'POST' }),
};

export const marketingApi = {
  offers: () => request<Offer[]>({ url: '/c/marketing/offers', auth: false }),
};

export const growthApi = {
  resolve: (code: string) =>
    request<unknown>({ url: '/g/attribution/resolve', method: 'POST', silent: true, data: { code } }),
  track: (payload: { eventName: string; page?: string; refType?: string; refId?: string; payload?: Dict }) =>
    request<unknown>({
      url: '/g/events',
      method: 'POST',
      silent: true,
      data: { eventId: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`, ...payload },
    }),
};
