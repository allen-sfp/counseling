import { request } from './http';

// ---------------- 通用 ----------------

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type Dict = Record<string, unknown>;

const clean = (params: Dict): Dict =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''));

// ---------------- 类型 ----------------

export interface Tenant {
  tenantId: string;
  ownerUserId: string;
  name: string;
  status: string;
  createdAt: string;
}

export interface Counselor {
  counselorId: string;
  userId: string;
  tenantId: string;
  realName: string;
  gender: string | null;
  avatarUrl: string | null;
  phoneMasked: string | null;
  title: string | null;
  intro: string | null;
  years: number;
  style: string | null;
  tags: string[] | null;
  certType: string | null;
  certFiles: string[] | null;
  credentialNo: string | null;
  credentialExpireAt: string | null;
  status: string;
  reviewRemark: string | null;
  submittedAt: string | null;
  activeAt: string | null;
  rating: number;
  orderCount: number;
  isListed: boolean;
  createdAt: string;
}

export interface Offering {
  offeringId: string;
  counselorId: string;
  title: string;
  type: string;
  durationMin: number;
  priceCent: number;
  originalPriceCent: number | null;
  description: string | null;
  status: string;
  reviewRemark: string | null;
  salesCount: number;
  createdAt: string;
}

export interface Order {
  orderId: string;
  orderNo: string;
  userId: string;
  counselorId: string | null;
  skuId: string;
  skuType: string;
  title: string;
  amountCent: number;
  discountCent: number;
  payAmountCent: number;
  status: string;
  channelId: string | null;
  marketingCode: string | null;
  refType: string | null;
  refId: string | null;
  paidAt: string | null;
  fulfilledAt: string | null;
  createdAt: string;
}

export interface Refund {
  refundId: string;
  refundNo: string;
  orderId: string;
  userId: string;
  amountCent: number;
  reason: string;
  status: string;
  applicantRole: string;
  reviewRemark: string | null;
  createdAt: string;
}

export interface Settlement {
  settlementId: string;
  settlementNo: string;
  tenantId: string;
  counselorId: string;
  periodStart: string;
  periodEnd: string;
  orderCount: number;
  grossAmountCent: number;
  platformFeeCent: number;
  counselorAmountCent: number;
  status: string;
  createdAt: string;
}

export interface Withdrawal {
  withdrawalId: string;
  withdrawalNo: string;
  tenantId: string;
  counselorId: string;
  amountCent: number;
  feeCent: number;
  status: string;
  remark: string | null;
  createdAt: string;
}

export interface ContentItem {
  contentId: string;
  classId: string | null;
  authorCounselorId: string | null;
  title: string;
  type: string;
  body: string | null;
  status: string;
  riskHits: string[] | null;
  reviewRemark: string | null;
  publishedAt: string | null;
  createdAt: string;
}

export interface LearningClass {
  classId: string;
  title: string;
  description: string | null;
  status: string;
  sort: number;
  createdAt: string;
}

export interface Scale {
  scaleId: string;
  code: string;
  name: string;
  category: string | null;
  description: string | null;
  durationMin: number;
  priceCent: number;
  isPaid: boolean;
  status: string;
  questions?: unknown[];
}

export interface ImAdminSession {
  sessionId: string;
  counselorId: string;
  clientUserId: string;
  counselorName?: string | null;
  clientName?: string | null;
  lastMessageAt: string | null;
  unreadCounselor: number;
  unreadClient: number;
  status: string;
  createdAt: string;
}

export interface RiskMessage {
  messageId: string;
  sessionId: string;
  senderRole: string;
  content?: string;
  riskFlag: { level: string; hits: string[] } | null;
  counselorId: string | null;
  counselorName: string | null;
  clientUserId: string | null;
  clientName: string | null;
  clientRiskLevel: string | null;
  createdAt: string;
}

export interface MarketingConfig {
  configId: string;
  code: string;
  name: string;
  type: string;
  rules: Dict;
  status: string;
  version: number;
  createdBy: string;
  approvedBy: string | null;
  startAt: string | null;
  endAt: string | null;
  createdAt: string;
}

export interface Channel {
  channelId: string;
  code: string;
  name: string;
  type: string;
  noteId: string | null;
  landingType: string;
  clickCount: number;
  registerCount: number;
  assessmentCount: number;
  orderCount: number;
  payAmountCent: number;
  costCent: number;
  status: string;
  createdAt: string;
}

export interface ChannelRoi extends Channel {
  registerRate: number;
  orderRate: number;
  avgOrderCent: number;
  roi: number | null;
}

export interface FunnelView {
  click: number;
  register: number;
  assessmentStart: number;
  assessmentDone: number;
  paidOrder: number;
  payAmountCent: number;
  rates: { clickToRegister: number; registerToAssessment: number; assessmentToPay: number };
}

export interface FunnelStage {
  stage: string;
  label: string;
  count: number;
  rateFromPrev: number | null;
}

export interface DashboardOverview {
  range: { days: number; from: string; to: string };
  northStar: {
    paidAmountCent: number;
    paidOrders: number;
    paidUsers: number;
    newAssessments: number;
    newLeads: number;
    repurchaseUsers: number;
    repurchaseRate: number | null;
  };
  funnel: FunnelStage[];
  paidFunnel: FunnelStage[];
  roi: { items: ChannelRoi[]; totals: ChannelRoi };
  notes: NoteRoi[];
  supply: {
    counselors: { total: number; active: number; pendingReview: number; listed: number; expiringSoon: number };
    appointments: { today: number; upcoming7d: number; completionRate: number | null; cancelRate: number | null };
    assessments: { highRisk: number; pendingInterpretation: number };
  };
  trend: Array<{ date: string; paidOrders: number; paidAmountCent: number; assessments: number }>;
}

export interface NoteRoi {
  noteId: string;
  title: string;
  status: string;
  channelCode: string | null;
  views: number;
  likes: number;
  comments: number;
  collects: number;
  dms: number;
  leads: number;
  registerCount: number;
  assessmentCount: number;
  orderCount: number;
  payAmountCent: number;
  costCent: number;
  roi: number | null;
  leadRate: number | null;
  paidConversion: number | null;
  attributionMissing: boolean;
}

export interface XhsKeyword {
  keywordId: string;
  word: string;
  category: string | null;
  searchVolume: number;
  competition: string;
  intent: string | null;
  status: string;
  note: string | null;
}

export interface XhsTopic {
  topicId: string;
  title: string;
  keywordIds: string[] | null;
  angle: string | null;
  audience: string | null;
  painPoints: string | null;
  status: string;
  score: number;
  createdAt: string;
}

export interface XhsNote {
  noteId: string;
  title: string;
  body: string | null;
  topicId: string | null;
  accountId: string | null;
  keywordIds: string[] | null;
  status: string;
  riskHits: string[] | null;
  channelId: string | null;
  channelCode: string | null;
  reviewRemark: string | null;
  views: number;
  likes: number;
  comments: number;
  collects: number;
  dms: number;
  leads: number;
  publishedAt: string | null;
  createdAt: string;
}

export interface XhsAccount {
  accountId: string;
  nickname: string;
  xhsUserId: string | null;
  persona: string | null;
  category: string | null;
  followerCount: number;
  noteCount: number;
  healthScore: number;
  status: string;
  dailyLimit: number;
  lastPublishAt: string | null;
}

export interface XhsScript {
  scriptId: string;
  scene: string;
  title: string;
  content: string;
  tags: string[] | null;
  useCount: number;
  conversionRate: number;
  status: string;
}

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

// ---------------- 租户 ----------------

export const tenantApi = {
  list: (params: Dict) => request<Paged<Tenant>>({ url: '/o/tenants', params: clean(params) }),
};

// ---------------- 咨询师与服务 ----------------

export const counselorAdminApi = {
  list: (params: Dict) => request<Paged<Counselor>>({ url: '/o/counselors', params: clean(params) }),
  detail: (counselorId: string) => request<Counselor>({ url: `/o/counselors/${counselorId}` }),
  credential: (counselorId: string) =>
    request<{ certNo: string | null; certFiles: string[] | null }>({ url: `/o/counselors/${counselorId}/credential` }),
  approve: (counselorId: string, remark?: string) =>
    request<Counselor>({ url: `/o/counselors/${counselorId}/approve`, method: 'POST', data: { remark } }),
  reject: (counselorId: string, remark: string) =>
    request<Counselor>({ url: `/o/counselors/${counselorId}/reject`, method: 'POST', data: { remark } }),
  suspend: (counselorId: string, action: 'suspend' | 'resume') =>
    request<Counselor>({ url: `/o/counselors/${counselorId}/suspend`, method: 'POST', data: { action } }),
  services: (params: Dict) => request<Paged<Offering>>({ url: '/o/services', params: clean(params) }),
  approveService: (offeringId: string, remark?: string) =>
    request<Offering>({ url: `/o/services/${offeringId}/approve`, method: 'POST', data: { remark } }),
  rejectService: (offeringId: string, remark: string) =>
    request<Offering>({ url: `/o/services/${offeringId}/reject`, method: 'POST', data: { remark } }),
  offlineService: (offeringId: string) =>
    request<Offering>({ url: `/o/services/${offeringId}/offline`, method: 'POST' }),
};

// ---------------- 订单/退款/结算 ----------------

export const orderAdminApi = {
  list: (params: Dict) => request<Paged<Order>>({ url: '/o/orders', params: clean(params) }),
  detail: (orderId: string) => request<Order & { payments?: unknown[]; refunds?: Refund[] }>({ url: `/o/orders/${orderId}` }),
  refunds: (params: Dict) => request<Paged<Refund>>({ url: '/o/refunds', params: clean(params) }),
  approveRefund: (refundId: string, remark?: string) =>
    request<Refund>({ url: `/o/refunds/${refundId}/approve`, method: 'POST', data: { remark } }),
  rejectRefund: (refundId: string, remark: string) =>
    request<Refund>({ url: `/o/refunds/${refundId}/reject`, method: 'POST', data: { remark } }),
  exportOrders: (params: Dict) =>
    request<{ fileName: string; content: string }>({ url: '/o/orders/export', params: clean(params) }),
};

export const settlementAdminApi = {
  list: (params: Dict) => request<Paged<Settlement>>({ url: '/o/settlements', params: clean(params) }),
  generate: (data: { periodStart: string; periodEnd: string }) =>
    request<{ created: number }>({ url: '/o/settlements/generate', method: 'POST', data }),
  confirm: (settlementId: string) =>
    request<Settlement>({ url: `/o/settlements/${settlementId}/confirm`, method: 'POST' }),
  markPaid: (settlementId: string) =>
    request<Settlement>({ url: `/o/settlements/${settlementId}/paid`, method: 'POST' }),
  exportSettlements: (params: Dict) =>
    request<{ fileName: string; content: string }>({ url: '/o/settlements/export', params: clean(params) }),
  withdrawals: (params: Dict) => request<Paged<Withdrawal>>({ url: '/o/withdrawals', params: clean(params) }),
  approveWithdrawal: (withdrawalId: string, remark?: string) =>
    request<Withdrawal>({ url: `/o/withdrawals/${withdrawalId}/approve`, method: 'POST', data: { remark } }),
  rejectWithdrawal: (withdrawalId: string, remark: string) =>
    request<Withdrawal>({ url: `/o/withdrawals/${withdrawalId}/reject`, method: 'POST', data: { remark } }),
  paidWithdrawal: (withdrawalId: string) =>
    request<Withdrawal>({ url: `/o/withdrawals/${withdrawalId}/paid`, method: 'POST' }),
};

// ---------------- 内容/量表/IM ----------------

export const contentAdminApi = {
  list: (params: Dict) => request<Paged<ContentItem>>({ url: '/o/contents', params: clean(params) }),
  detail: (contentId: string) => request<ContentItem>({ url: `/o/contents/${contentId}` }),
  approve: (contentId: string, remark?: string) =>
    request<ContentItem>({ url: `/o/contents/${contentId}/approve`, method: 'POST', data: { remark } }),
  reject: (contentId: string, remark: string) =>
    request<ContentItem>({ url: `/o/contents/${contentId}/reject`, method: 'POST', data: { remark } }),
  publish: (contentId: string) =>
    request<ContentItem>({ url: `/o/contents/${contentId}/publish`, method: 'POST' }),
  offline: (contentId: string) =>
    request<ContentItem>({ url: `/o/contents/${contentId}/offline`, method: 'POST' }),
};

export const scaleAdminApi = {
  list: () =>
    request<Paged<Scale> & { questionCounts: Record<string, number> }>({ url: '/o/scales' }),
  status: (scaleId: string, status: 'draft' | 'published' | 'offline') =>
    request<Scale>({ url: `/o/scales/${scaleId}/status`, method: 'POST', data: { status } }),
};

export const imAdminApi = {
  sessions: (params: Dict) => request<Paged<ImAdminSession>>({ url: '/o/im/sessions', params: clean(params) }),
  riskMessages: (params: Dict) => request<Paged<RiskMessage>>({ url: '/o/im/risk-messages', params: clean(params) }),
};

// ---------------- 营销 ----------------

export const marketingAdminApi = {
  list: (params: Dict) => request<Paged<MarketingConfig>>({ url: '/o/marketing-configs', params: clean(params) }),
  create: (data: Dict) => request<MarketingConfig>({ url: '/o/marketing-configs', method: 'POST', data }),
  update: (configId: string, data: Dict) =>
    request<MarketingConfig>({ url: `/o/marketing-configs/${configId}`, method: 'PUT', data }),
  submit: (configId: string) =>
    request<MarketingConfig>({ url: `/o/marketing-configs/${configId}/submit`, method: 'POST' }),
  approve: (configId: string, remark?: string) =>
    request<MarketingConfig>({ url: `/o/marketing-configs/${configId}/approve`, method: 'POST', data: { remark } }),
  reject: (configId: string, remark: string) =>
    request<MarketingConfig>({ url: `/o/marketing-configs/${configId}/reject`, method: 'POST', data: { remark } }),
  offline: (configId: string) =>
    request<MarketingConfig>({ url: `/o/marketing-configs/${configId}/offline`, method: 'POST' }),
};

// ---------------- 渠道/归因/看板 ----------------

export const growthAdminApi = {
  channels: (params: Dict) => request<Paged<Channel>>({ url: '/o/channels', params: clean(params) }),
  createChannel: (data: Dict) => request<Channel>({ url: '/o/channels', method: 'POST', data }),
  updateChannel: (channelId: string, data: Dict) =>
    request<Channel>({ url: `/o/channels/${channelId}`, method: 'PUT', data }),
  roi: () => request<{ items: ChannelRoi[]; totals: ChannelRoi }>({ url: '/o/attribution/roi' }),
  funnel: () => request<FunnelView>({ url: '/o/attribution/funnel' }),
};

export const dashboardApi = {
  overview: (days: number) => request<DashboardOverview>({ url: '/o/dashboard/overview', params: { days } }),
};

// ---------------- 小红书 ----------------

export const xhsAdminApi = {
  overview: () => request<XhsOverview>({ url: '/o/xhs/overview' }),
  keywords: (params: Dict) => request<Paged<XhsKeyword>>({ url: '/o/xhs/keywords', params: clean(params) }),
  createKeyword: (data: Dict) => request<XhsKeyword>({ url: '/o/xhs/keywords', method: 'POST', data }),
  updateKeyword: (keywordId: string, data: Dict) =>
    request<XhsKeyword>({ url: `/o/xhs/keywords/${keywordId}`, method: 'PUT', data }),
  deleteKeyword: (keywordId: string) => request<{ ok: true }>({ url: `/o/xhs/keywords/${keywordId}`, method: 'DELETE' }),
  topics: (params: Dict) => request<Paged<XhsTopic>>({ url: '/o/xhs/topics', params: clean(params) }),
  createTopic: (data: Dict) => request<XhsTopic>({ url: '/o/xhs/topics', method: 'POST', data }),
  updateTopic: (topicId: string, data: Dict) =>
    request<XhsTopic>({ url: `/o/xhs/topics/${topicId}`, method: 'PUT', data }),
  generateNote: (topicId: string, data: Dict) =>
    request<XhsNote>({ url: `/o/xhs/topics/${topicId}/generate-note`, method: 'POST', data }),
  notes: (params: Dict) => request<Paged<XhsNote>>({ url: '/o/xhs/notes', params: clean(params) }),
  createNote: (data: Dict) => request<XhsNote>({ url: '/o/xhs/notes', method: 'POST', data }),
  updateNote: (noteId: string, data: Dict) => request<XhsNote>({ url: `/o/xhs/notes/${noteId}`, method: 'PUT', data }),
  submitNote: (noteId: string) => request<XhsNote>({ url: `/o/xhs/notes/${noteId}/submit`, method: 'POST' }),
  reviewNote: (noteId: string, data: { action: 'approve' | 'reject'; remark?: string }) =>
    request<XhsNote>({ url: `/o/xhs/notes/${noteId}/review`, method: 'POST', data }),
  publishNote: (noteId: string, data: Dict) =>
    request<XhsNote>({ url: `/o/xhs/notes/${noteId}/publish`, method: 'POST', data }),
  saveMetrics: (noteId: string, data: Dict) =>
    request<XhsNote>({ url: `/o/xhs/notes/${noteId}/metrics`, method: 'POST', data }),
  accounts: (params: Dict) => request<Paged<XhsAccount>>({ url: '/o/xhs/accounts', params: clean(params) }),
  createAccount: (data: Dict) => request<XhsAccount>({ url: '/o/xhs/accounts', method: 'POST', data }),
  updateAccount: (accountId: string, data: Dict) =>
    request<XhsAccount>({ url: `/o/xhs/accounts/${accountId}`, method: 'PUT', data }),
  scripts: (params: Dict) => request<Paged<XhsScript>>({ url: '/o/xhs/scripts', params: clean(params) }),
  createScript: (data: Dict) => request<XhsScript>({ url: '/o/xhs/scripts', method: 'POST', data }),
  updateScript: (scriptId: string, data: Dict) =>
    request<XhsScript>({ url: `/o/xhs/scripts/${scriptId}`, method: 'PUT', data }),
  deleteScript: (scriptId: string) => request<{ ok: true }>({ url: `/o/xhs/scripts/${scriptId}`, method: 'DELETE' }),
};

// ---------------- 用户反馈 ----------------

export interface UserFeedback {
  feedbackId: string;
  userId: string | null;
  type: 'problem' | 'suggestion' | 'other';
  content: string;
  contact: string | null;
  status: 'pending' | 'resolved' | 'ignored';
  createdAt: string;
  updatedAt: string;
}

export const feedbackAdminApi = {
  list: (params: Dict) => request<Paged<UserFeedback>>({ url: '/o/feedbacks', params: clean(params) }),
  updateStatus: (feedbackId: string, status: 'resolved' | 'ignored' | 'pending') =>
    request<{ feedbackId: string; status: string }>({
      url: `/o/feedbacks/${feedbackId}/status`,
      method: 'PUT',
      data: { status },
    }),
};

/** 下载 CSV 文本（审计导出/对账） */
export function downloadText(fileName: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
