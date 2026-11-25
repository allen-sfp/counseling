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
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  );

// ---------------- 类型 ----------------

export type CounselorStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'active' | 'suspended';

export interface CounselorProfile {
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
  status: CounselorStatus;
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
  tenantId: string;
  title: string;
  type: 'single' | 'package' | 'text';
  durationMin: number;
  priceCent: number;
  originalPriceCent: number | null;
  description: string | null;
  coverUrl: string | null;
  tags: string[] | null;
  status: string;
  reviewRemark: string | null;
  salesCount: number;
  createdAt: string;
}

export type RiskLevel = 'normal' | 'attention' | 'high';

export interface ClientProfile {
  profileId: string;
  userId: string;
  tenantId: string;
  counselorId: string;
  name: string;
  gender: string | null;
  birthYear: number | null;
  phoneMasked: string | null;
  tags: string[] | null;
  mainIssues: string | null;
  riskLevel: RiskLevel;
  sourceChannelId: string | null;
  status: 'active' | 'archived';
  lastContactAt: string | null;
  createdAt: string;
}

export interface ClientDetail extends ClientProfile {
  note: string | null;
  emergencyContact: string | null;
}

export interface TimelineEvent {
  eventId: string;
  type: string;
  title: string;
  content: string | null;
  refType: string | null;
  refId: string | null;
  occurredAt: string;
}

export interface CareReminder {
  reminderId: string;
  profileId: string;
  title: string;
  content: string;
  remindAt: string;
  channels: string[] | null;
  status: 'pending' | 'sent' | 'cancelled';
  createdAt: string;
}

export interface ScheduleSlot {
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

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'completed'
  | 'canceled'
  | 'no_show'
  | 'expired';

export interface Appointment {
  appointmentId: string;
  orderId: string | null;
  slotId: string;
  userId: string;
  counselorId: string;
  startAt: string;
  endAt: string;
  mode: 'video' | 'voice' | 'text';
  status: AppointmentStatus;
  cancelReason: string | null;
  canceledBy: string | null;
  roomId: string | null;
  clientName?: string;
  clientProfileId?: string | null;
  clientRiskLevel?: string | null;
  clientTags?: string[] | null;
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
  clientName?: string | null;
  clientProfileId?: string | null;
  clientRiskLevel?: string | null;
  lastMessage?: string | null;
  createdAt: string;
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

export interface ScaleLite {
  scaleId: string;
  code: string;
  name: string;
  category: string | null;
  description: string | null;
  durationMin: number;
  priceCent: number;
  isPaid: boolean;
  questionCount: number;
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
  submittedAt: string | null;
  durationSec: number | null;
  unlocked: boolean;
  createdAt: string;
}

export interface Assignment {
  assignmentId: string;
  scaleName: string;
  profileId: string | null;
  status: string;
  token: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface ReportView {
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
  status: 'pending' | 'confirmed' | 'paid';
  createdAt: string;
}

export interface SettlementSummary {
  grossAmountCent: number;
  platformFeeCent: number;
  counselorAmountCent: number;
  confirmedAmountCent: number;
  paidAmountCent: number;
  pendingWithdrawalCent: number;
  availableCent: number;
}

export interface Withdrawal {
  withdrawalId: string;
  withdrawalNo: string;
  tenantId: string;
  counselorId: string;
  amountCent: number;
  feeCent: number;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  remark: string | null;
  createdAt: string;
}

export interface WorkbenchAppointment {
  appointmentId: string;
  userId: string;
  clientName: string | null;
  startAt: string;
  endAt: string;
  mode: 'video' | 'voice' | 'text';
  status: AppointmentStatus;
  roomId: string | null;
}

export interface WorkbenchOverview {
  counselor: {
    counselorId: string;
    realName: string;
    status: CounselorStatus;
    rating: number;
    isListed: boolean;
    orderCount: number;
    credentialExpireAt: string | null;
  } | null;
  today: { date: string; appointments: WorkbenchAppointment[] };
  upcoming: WorkbenchAppointment[];
  counts: {
    todayAppointments: number;
    pendingConfirm: number;
    upcoming7d: number;
    pendingInterpretation: number;
    highRiskClients: number;
    unreadMessages: number;
    unreadNotifications: number;
  };
  riskClients: Array<{
    profileId: string;
    name: string;
    riskLevel: string;
    mainIssues: string | null;
    lastContactAt: string | null;
  }>;
  pendingReports: Array<{
    reportId: string;
    assessmentId: string;
    riskLevel: string;
    createdAt: string;
  }>;
  revenue: { monthSettledCent: number; pendingSettleCent: number };
  alerts: string[];
}

// ---------------- 资质与服务 ----------------

export const counselorApi = {
  profile: () => request<CounselorProfile | null>({ url: '/z/counselor/profile' }),
  saveProfile: (data: Dict) => request<CounselorProfile>({ url: '/z/counselor/profile', method: 'PUT', data }),
  submit: () => request<CounselorProfile>({ url: '/z/counselor/submit', method: 'POST' }),
  renew: (data: { credentialNo: string; credentialExpireAt: string; certFiles?: string[] }) =>
    request<CounselorProfile>({ url: '/z/counselor/renew', method: 'POST', data }),
  services: () => request<Offering[]>({ url: '/z/services' }),
  createService: (data: Dict) => request<Offering>({ url: '/z/services', method: 'POST', data }),
  updateService: (offeringId: string, data: Dict) =>
    request<Offering>({ url: `/z/services/${offeringId}`, method: 'PUT', data }),
  submitService: (offeringId: string) =>
    request<Offering>({ url: `/z/services/${offeringId}/submit`, method: 'POST' }),
  offlineService: (offeringId: string) =>
    request<Offering>({ url: `/z/services/${offeringId}/offline`, method: 'POST' }),
};

// ---------------- 来访者 ----------------

export const clientApi = {
  list: (params: Dict) => request<Paged<ClientProfile>>({ url: '/z/clients', params: clean(params) }),
  create: (data: Dict) => request<ClientProfile>({ url: '/z/clients', method: 'POST', data }),
  detail: (profileId: string) => request<ClientDetail>({ url: `/z/clients/${profileId}` }),
  update: (profileId: string, data: Dict) =>
    request<ClientProfile>({ url: `/z/clients/${profileId}`, method: 'PUT', data }),
  archive: (profileId: string) => request<ClientProfile>({ url: `/z/clients/${profileId}/archive`, method: 'POST' }),
  timeline: (profileId: string, type?: string) =>
    request<TimelineEvent[]>({ url: `/z/clients/${profileId}/timeline`, params: clean({ type }) }),
  addTimeline: (profileId: string, data: Dict) =>
    request<TimelineEvent>({ url: `/z/clients/${profileId}/timeline`, method: 'POST', data }),
  reminders: (params: Dict) => request<CareReminder[]>({ url: '/z/clients/reminders', params: clean(params) }),
  createReminder: (data: Dict) => request<CareReminder>({ url: '/z/clients/reminders', method: 'POST', data }),
  cancelReminder: (reminderId: string) =>
    request<CareReminder>({ url: `/z/clients/reminders/${reminderId}/cancel`, method: 'POST' }),
};

// ---------------- 排班与预约 ----------------

export const scheduleApi = {
  slots: (params: Dict) =>
    request<{ items: ScheduleSlot[]; from: string; to: string }>({ url: '/z/schedules/slots', params: clean(params) }),
  createSlot: (data: Dict) => request<ScheduleSlot>({ url: '/z/schedules/slots', method: 'POST', data }),
  batchSlots: (data: Dict) =>
    request<ScheduleSlot[]>({ url: '/z/schedules/slots/batch', method: 'POST', data }),
  closeSlot: (slotId: string) =>
    request<ScheduleSlot>({ url: `/z/schedules/slots/${slotId}/close`, method: 'POST' }),
  appointments: (params: Dict) =>
    request<Appointment[]>({ url: '/z/appointments', params: clean(params) }),
  complete: (appointmentId: string, data: { result: 'completed' | 'no_show'; remark?: string }) =>
    request<Appointment>({ url: `/z/appointments/${appointmentId}/complete`, method: 'POST', data }),
  cancel: (appointmentId: string, reason: string) =>
    request<Appointment>({ url: `/z/appointments/${appointmentId}/cancel`, method: 'POST', data: { reason } }),
};

// ---------------- IM ----------------

export const imApi = {
  sessions: () => request<ImSession[]>({ url: '/z/im/sessions' }),
  open: (userId: string) => request<ImSession>({ url: '/z/im/sessions', method: 'POST', data: { userId } }),
  unreadCount: () => request<{ count: number }>({ url: '/z/im/unread-count' }),
  messages: (sessionId: string, before?: string) =>
    request<{ items: ImMessage[]; hasMore: boolean }>({
      url: `/z/im/sessions/${sessionId}/messages`,
      params: clean({ before, limit: 30 }),
    }),
  send: (sessionId: string, content: string, type: 'text' | 'image' = 'text') =>
    request<ImMessage>({ url: `/z/im/sessions/${sessionId}/messages`, method: 'POST', data: { content, type } }),
  read: (sessionId: string) => request<{ ok: true }>({ url: `/z/im/sessions/${sessionId}/read`, method: 'POST' }),
  close: (sessionId: string) => request<ImSession>({ url: `/z/im/sessions/${sessionId}/close`, method: 'POST' }),
};

// ---------------- 测评与报告 ----------------

export const assessmentApi = {
  scales: () => request<Paged<ScaleLite>>({ url: '/c/scales' }),
  list: (params: Dict) => request<Paged<Assessment>>({ url: '/z/assessments', params: clean(params) }),
  assignments: () => request<Assignment[]>({ url: '/z/assessments/assignments' }),
  assign: (data: { scaleId: string; profileId?: string; expiresInDays?: number }) =>
    request<Assignment>({ url: '/z/assessments/assign', method: 'POST', data }),
  reports: () => request<ReportView[]>({ url: '/z/reports' }),
  interpret: (reportId: string, interpretation: string) =>
    request<ReportView>({ url: `/z/reports/${reportId}/interpret`, method: 'POST', data: { interpretation } }),
};

// ---------------- 结算 ----------------

export const settlementApi = {
  settlements: () =>
    request<{ items: Settlement[]; summary: SettlementSummary }>({ url: '/z/settlements' }),
  withdrawals: () => request<Withdrawal[]>({ url: '/z/withdrawals' }),
  createWithdrawal: (data: { amountCent: number; bankAccount: string }) =>
    request<Withdrawal>({ url: '/z/withdrawals', method: 'POST', data }),
};

// ---------------- 工作台 ----------------

export const workbenchApi = {
  overview: () => request<WorkbenchOverview>({ url: '/z/workbench/overview' }),
};
