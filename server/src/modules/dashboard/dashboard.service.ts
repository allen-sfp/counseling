import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, IsNull, MoreThanOrEqual, Not, Repository } from 'typeorm';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { BizAssessment, BizReport } from '../../database/entities/business-assessment.entities';
import { BizClientProfile, BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizChannel } from '../../database/entities/business-growth.entities';
import { BizAppointment, BizImSession } from '../../database/entities/business-schedule.entities';
import { BizOrder, BizSettlement } from '../../database/entities/business-order.entities';
import { BizXhsNote } from '../../database/entities/business-xhs.entities';
import { ChannelRoiView, GrowthService } from '../growth/growth.service';
import { CounselorResolver } from '../shared/counselor-resolver.service';
import { NotificationService } from '../shared/notification.service';
import { DashboardOverviewQueryDto } from './dashboard.dto';

export interface FunnelStage {
  stage: string;
  label: string;
  count: number;
  /** 相对上一环节的转化率（百分比，1 位小数）；首环节为 null */
  rateFromPrev: number | null;
}

export interface NoteRoiRow {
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
  /** 线索率 = leads / views（%） */
  leadRate: number | null;
  /** 付费转化 = 下单数 / 授权数（%） */
  paidConversion: number | null;
  /** 归因缺失：已发布但无渠道码或渠道记录丢失（X5-03） */
  attributionMissing: boolean;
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
  roi: { items: ChannelRoiView[]; totals: ChannelRoiView };
  notes: NoteRoiRow[];
  supply: {
    counselors: { total: number; active: number; pendingReview: number; listed: number; expiringSoon: number };
    appointments: {
      today: number;
      upcoming7d: number;
      completionRate: number | null;
      cancelRate: number | null;
    };
    assessments: { highRisk: number; pendingInterpretation: number };
  };
  trend: Array<{ date: string; paidOrders: number; paidAmountCent: number; assessments: number }>;
}

export interface WorkbenchAppointment {
  appointmentId: string;
  userId: string;
  clientName: string | null;
  startAt: Date;
  endAt: Date;
  mode: string;
  status: string;
  roomId: string | null;
}

export interface CounselorWorkbenchOverview {
  counselor: {
    counselorId: string;
    realName: string;
    status: string;
    rating: number;
    isListed: boolean;
    orderCount: number;
    credentialExpireAt: Date | null;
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
  riskClients: Array<{ profileId: string; name: string; riskLevel: string; mainIssues: string | null; lastContactAt: Date | null }>;
  pendingReports: Array<{ reportId: string; assessmentId: string; riskLevel: string; createdAt: Date }>;
  revenue: { monthSettledCent: number; pendingSettleCent: number };
  alerts: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate());

const addDays = (date: Date, days: number): Date => new Date(date.getTime() + days * DAY_MS);

const formatDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** 百分比（1 位小数）；分母为 0 时返回 null */
const percent = (current: number, base: number): number | null =>
  base > 0 ? Math.round((current / base) * 1000) / 10 : null;

const round2 = (value: number): number => Math.round(value * 100) / 100;

const toFunnel = (stages: Array<{ stage: string; label: string; count: number }>): FunnelStage[] =>
  stages.map((stage, index) => ({
    ...stage,
    rateFromPrev: index === 0 ? null : percent(stage.count, stages[index - 1].count),
  }));

/**
 * 数据看板（O4）与咨询师工作台（Z1）：
 * - 漏斗：笔记曝光 → 落地页访问 → 授权登录 → 测评参与 → 测评完成 → 报告解锁 → 咨询师触达 → 下单 → 支付；
 * - 付费子漏斗：触点曝光 → 触点点击 → 下单 → 支付 → 权益解锁（P4）；
 * - ROI：复用增长归因口径（G-34），按渠道与笔记维度输出，归因缺失显式标记（X5-03）；
 * - 供给：咨询师/预约/测评履约指标，全部按天聚合趋势；
 * - 工作台：今日预约、待确认、待解读测评、未读消息、高风险来访者（Z1-01~Z1-03）。
 */
@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(BizXhsNote) private readonly notes: Repository<BizXhsNote>,
    @InjectRepository(BizChannel) private readonly channels: Repository<BizChannel>,
    @InjectRepository(BizCounselor) private readonly counselors: Repository<BizCounselor>,
    @InjectRepository(BizClientProfile) private readonly profiles: Repository<BizClientProfile>,
    @InjectRepository(BizAppointment) private readonly appointments: Repository<BizAppointment>,
    @InjectRepository(BizImSession) private readonly sessions: Repository<BizImSession>,
    @InjectRepository(BizOrder) private readonly orders: Repository<BizOrder>,
    @InjectRepository(BizSettlement) private readonly settlements: Repository<BizSettlement>,
    @InjectRepository(BizAssessment) private readonly assessments: Repository<BizAssessment>,
    @InjectRepository(BizReport) private readonly reports: Repository<BizReport>,
    private readonly growth: GrowthService,
    private readonly counselorResolver: CounselorResolver,
    private readonly notifications: NotificationService,
  ) {}

  async overview(query: DashboardOverviewQueryDto): Promise<DashboardOverview> {
    const days = query.days ?? 30;
    const to = new Date();
    const from = startOfDay(addDays(to, -(days - 1)));
    const todayStart = startOfDay(to);
    const tomorrowStart = addDays(todayStart, 1);

    const [roi, noteRows, assessmentAgg, reportUnlocked, imCount, orderAgg, repurchaseRows, supply, trendOrders, trendAssessments, noteChannels] =
      await Promise.all([
        this.growth.roi(),
        this.notes.find({ where: { status: In(['published', 'platform_rejected']) } }),
        this.assessments
          .createQueryBuilder('a')
          .select('COUNT(1)', 'total')
          .addSelect("SUM(CASE WHEN a.status IN ('submitted','scored') THEN 1 ELSE 0 END)", 'completed')
          .addSelect("SUM(CASE WHEN a.riskFlag = 'high' THEN 1 ELSE 0 END)", 'highRisk')
          .addSelect("SUM(CASE WHEN a.status = 'scored' THEN 1 ELSE 0 END)", 'scored')
          .where('a.createdAt BETWEEN :from AND :to', { from, to })
          .getRawOne<{ total: string; completed: string; highRisk: string; scored: string }>(),
        this.reports.count({ where: { unlocked: true, createdAt: Between(from, to) } }),
        this.sessions.count({ where: { createdAt: Between(from, to) } }),
        this.orders
          .createQueryBuilder('o')
          .select('COUNT(1)', 'total')
          .addSelect('COUNT(DISTINCT o.userId)', 'users')
          .addSelect("SUM(CASE WHEN o.status IN ('paid','fulfilled') THEN 1 ELSE 0 END)", 'paid')
          .addSelect("SUM(CASE WHEN o.status = 'fulfilled' THEN 1 ELSE 0 END)", 'fulfilled')
          .addSelect("SUM(CASE WHEN o.status IN ('paid','fulfilled') THEN o.payAmountCent ELSE 0 END)", 'paidAmountCent')
          .where('o.createdAt BETWEEN :from AND :to', { from, to })
          .getRawOne<{ total: string; users: string; paid: string; fulfilled: string; paidAmountCent: string }>(),
        this.orders
          .createQueryBuilder('o')
          .select('o.userId', 'userId')
          .where("o.status IN ('paid','fulfilled')")
          .andWhere('o.paidAt >= :from AND o.paidAt <= :to', { from, to })
          .groupBy('o.userId')
          .having('COUNT(1) >= 2')
          .getRawMany<{ userId: string }>(),
        this.supplyMetrics(todayStart, tomorrowStart),
        this.orders.find({
          where: { status: In(['paid', 'fulfilled']), paidAt: Between(from, to) },
          select: ['paidAt', 'payAmountCent'],
        }),
        this.assessments.find({ where: { createdAt: Between(from, to) }, select: ['createdAt'] }),
        this.channels.find({ where: { noteId: Not(IsNull()) } }),
      ]);

    const viewTotals = noteRows.reduce(
      (acc, note) => {
        acc.views += note.views;
        acc.likes += note.likes;
        acc.comments += note.comments;
        acc.collects += note.collects;
        acc.dms += note.dms;
        acc.leads += note.leads;
        return acc;
      },
      { views: 0, likes: 0, comments: 0, collects: 0, dms: 0, leads: 0 },
    );

    const assessmentTotal = Number(assessmentAgg?.total ?? 0);
    const assessmentCompleted = Number(assessmentAgg?.completed ?? 0);
    const orderTotal = Number(orderAgg?.total ?? 0);
    const paidOrders = Number(orderAgg?.paid ?? 0);
    const fulfilledOrders = Number(orderAgg?.fulfilled ?? 0);
    const paidUsers = Number(orderAgg?.users ?? 0);
    const paidAmountCent = Number(orderAgg?.paidAmountCent ?? 0);
    const repurchaseUsers = repurchaseRows.length;

    const funnel = toFunnel([
      { stage: 'note_exposure', label: '笔记曝光', count: viewTotals.views },
      { stage: 'landing_view', label: '落地页访问', count: roi.totals.clickCount },
      { stage: 'login', label: '授权登录', count: roi.totals.registerCount },
      { stage: 'assessment_start', label: '测评参与', count: assessmentTotal },
      { stage: 'assessment_complete', label: '测评完成', count: assessmentCompleted },
      { stage: 'report_unlock', label: '报告解锁', count: reportUnlocked },
      { stage: 'counselor_touch', label: '咨询师触达', count: imCount },
      { stage: 'order_create', label: '咨询下单', count: orderTotal },
      { stage: 'paid', label: '支付成交', count: paidOrders },
    ]);

    const paidFunnel = toFunnel([
      { stage: 'touch_exposure', label: '触点曝光', count: viewTotals.views },
      { stage: 'touch_click', label: '触点点击', count: roi.totals.clickCount },
      { stage: 'order_create', label: '下单', count: orderTotal },
      { stage: 'paid', label: '支付', count: paidOrders },
      { stage: 'entitlement_unlock', label: '权益解锁', count: fulfilledOrders },
    ]);

    const channelByNoteId = new Map(noteChannels.filter((channel) => channel.noteId).map((channel) => [channel.noteId as string, channel]));
    const notes: NoteRoiRow[] = noteRows
      .map((note) => {
        const channel = channelByNoteId.get(note.noteId);
        const costCent = channel?.costCent ?? 0;
        const notePayAmountCent = channel?.payAmountCent ?? 0;
        return {
          noteId: note.noteId,
          title: note.title,
          status: note.status,
          channelCode: note.channelCode,
          views: note.views,
          likes: note.likes,
          comments: note.comments,
          collects: note.collects,
          dms: note.dms,
          leads: note.leads,
          registerCount: channel?.registerCount ?? 0,
          assessmentCount: channel?.assessmentCount ?? 0,
          orderCount: channel?.orderCount ?? 0,
          payAmountCent: notePayAmountCent,
          costCent,
          roi: costCent > 0 ? round2(((notePayAmountCent - costCent) / costCent) * 100) : null,
          leadRate: percent(note.leads, note.views),
          paidConversion: percent(channel?.orderCount ?? 0, channel?.registerCount ?? 0),
          attributionMissing: !note.channelId || !channel,
        };
      })
      .sort((a, b) => b.views - a.views);

    const trend = this.buildTrend(from, days, trendOrders, trendAssessments);

    return {
      range: { days, from: formatDate(from), to: formatDate(to) },
      northStar: {
        paidAmountCent,
        paidOrders,
        paidUsers,
        newAssessments: assessmentTotal,
        newLeads: viewTotals.leads,
        repurchaseUsers,
        repurchaseRate: percent(repurchaseUsers, paidUsers),
      },
      funnel,
      paidFunnel,
      roi,
      notes,
      supply: {
        ...supply,
        assessments: {
          highRisk: Number(assessmentAgg?.highRisk ?? 0),
          pendingInterpretation: await this.countPendingInterpretation(),
        },
      },
      trend,
    };
  }

  async workbench(principal: AuthPrincipal): Promise<CounselorWorkbenchOverview> {
    const counselor = await this.counselorResolver.resolve(principal);
    const now = new Date();
    const todayStart = startOfDay(now);
    const tomorrowStart = addDays(todayStart, 1);
    const unreadNotifications = await this.notifications.unreadCount(principal.sub);

    if (!counselor) {
      return {
        counselor: null,
        today: { date: formatDate(now), appointments: [] },
        upcoming: [],
        counts: {
          todayAppointments: 0,
          pendingConfirm: 0,
          upcoming7d: 0,
          pendingInterpretation: 0,
          highRiskClients: 0,
          unreadMessages: 0,
          unreadNotifications,
        },
        riskClients: [],
        pendingReports: [],
        revenue: { monthSettledCent: 0, pendingSettleCent: 0 },
        alerts: ['尚未提交入驻资料，请先完成资质提交'],
      };
    }

    const counselorId = counselor.counselorId;
    const in7d = addDays(now, 7);

    const [profiles, todayAppointments, upcoming, pendingConfirm, upcoming7d, unreadMessages, riskProfiles, pendingReports, monthSettled, pendingSettle] =
      await Promise.all([
        this.profiles.find({ where: { counselorId }, take: 500 }),
        this.appointments
          .createQueryBuilder('a')
          .where('a.counselorId = :counselorId', { counselorId })
          .andWhere('a.startAt >= :todayStart AND a.startAt < :tomorrowStart', { todayStart, tomorrowStart })
          .orderBy('a.startAt', 'ASC')
          .take(20)
          .getMany(),
        this.appointments.find({
          where: { counselorId, status: In(['pending', 'confirmed']), startAt: MoreThanOrEqual(now) },
          order: { startAt: 'ASC' },
          take: 5,
        }),
        this.appointments.count({ where: { counselorId, status: 'pending' } }),
        this.appointments.count({
          where: { counselorId, status: In(['pending', 'confirmed']), startAt: Between(now, in7d) },
        }),
        this.sessions
          .createQueryBuilder('s')
          .select('COALESCE(SUM(s.unreadCounselor),0)', 'count')
          .where('s.counselorId = :counselorId', { counselorId })
          .getRawOne<{ count: string }>(),
        this.profiles.find({ where: { counselorId, riskLevel: 'high', status: 'active' }, take: 20 }),
        this.pendingReports(counselorId),
        this.settlements
          .createQueryBuilder('s')
          .select('COALESCE(SUM(s.counselorAmountCent),0)', 'amount')
          .where('s.counselorId = :counselorId', { counselorId })
          .andWhere("s.status IN ('confirmed','paid')")
          .andWhere('s.periodStart >= :monthStart', { monthStart: new Date(now.getFullYear(), now.getMonth(), 1) })
          .getRawOne<{ amount: string }>(),
        this.settlements
          .createQueryBuilder('s')
          .select('COALESCE(SUM(s.counselorAmountCent),0)', 'amount')
          .where('s.counselorId = :counselorId', { counselorId })
          .andWhere("s.status = 'pending'")
          .getRawOne<{ amount: string }>(),
      ]);

    const nameByUserId = new Map(profiles.map((profile) => [profile.userId, profile.name]));
    const decorate = (appointment: BizAppointment): WorkbenchAppointment => ({
      appointmentId: appointment.appointmentId,
      userId: appointment.userId,
      clientName: nameByUserId.get(appointment.userId) ?? null,
      startAt: appointment.startAt,
      endAt: appointment.endAt,
      mode: appointment.mode,
      status: appointment.status,
      roomId: appointment.roomId,
    });

    const alerts: string[] = [];
    if (counselor.status !== 'active' && counselor.status !== 'approved') {
      alerts.push('资质未生效，部分功能受限');
    }
    if (counselor.credentialExpireAt) {
      const daysToExpire = Math.ceil((counselor.credentialExpireAt.getTime() - now.getTime()) / DAY_MS);
      if (daysToExpire <= 30) {
        alerts.push(`资质将在 ${Math.max(daysToExpire, 0)} 天后到期，请及时续期`);
      }
    }
    if (pendingConfirm > 0) {
      alerts.push(`有 ${pendingConfirm} 个预约待确认`);
    }
    if (riskProfiles.length > 0) {
      alerts.push(`有 ${riskProfiles.length} 位高风险来访者需要关注`);
    }

    const monthSettledCent = Number(monthSettled?.amount ?? 0);
    const unreadMessagesCount = Number(unreadMessages?.count ?? 0);

    return {
      counselor: {
        counselorId,
        realName: counselor.realName,
        status: counselor.status,
        rating: counselor.rating,
        isListed: counselor.isListed,
        orderCount: counselor.orderCount,
        credentialExpireAt: counselor.credentialExpireAt,
      },
      today: { date: formatDate(now), appointments: todayAppointments.map(decorate) },
      upcoming: upcoming.map(decorate),
      counts: {
        todayAppointments: todayAppointments.length,
        pendingConfirm,
        upcoming7d,
        pendingInterpretation: pendingReports.length,
        highRiskClients: riskProfiles.length,
        unreadMessages: unreadMessagesCount,
        unreadNotifications,
      },
      riskClients: riskProfiles.map((profile) => ({
        profileId: profile.profileId,
        name: profile.name,
        riskLevel: profile.riskLevel,
        mainIssues: profile.mainIssues,
        lastContactAt: profile.lastContactAt,
      })),
      pendingReports,
      revenue: { monthSettledCent, pendingSettleCent: Number(pendingSettle?.amount ?? 0) },
      alerts,
    };
  }

  // ---------------- 内部工具 ----------------

  private async supplyMetrics(todayStart: Date, tomorrowStart: Date) {
    const now = new Date();
    const [total, active, pendingReview, listed, expiringSoon, today, upcoming7d, completed, cancelled, noShow] = await Promise.all([
      this.counselors.count(),
      this.counselors.count({ where: { status: 'active' } }),
      this.counselors.count({ where: { status: 'pending' } }),
      this.counselors.count({ where: { status: 'active', isListed: true } }),
      this.counselors.count({
        where: {
          status: In(['active', 'approved']),
          credentialExpireAt: Between(now, addDays(now, 30)),
        },
      }),
      this.appointments
        .createQueryBuilder('a')
        .where('a.startAt >= :todayStart AND a.startAt < :tomorrowStart', { todayStart, tomorrowStart })
        .getCount(),
      this.appointments.count({
        where: { status: In(['pending', 'confirmed']), startAt: Between(now, addDays(now, 7)) },
      }),
      this.appointments.count({ where: { status: 'completed' } }),
      this.appointments.count({ where: { status: 'cancelled' } }),
      this.appointments.count({ where: { status: 'no_show' } }),
    ]);
    const finished = completed + cancelled + noShow;
    return {
      counselors: { total, active, pendingReview, listed, expiringSoon },
      appointments: {
        today,
        upcoming7d,
        completionRate: percent(completed, finished),
        cancelRate: percent(cancelled + noShow, finished),
      },
    };
  }

  private async countPendingInterpretation(): Promise<number> {
    const scored = await this.assessments.find({
      where: { status: 'scored' },
      select: ['assessmentId'],
      take: 500,
    });
    if (!scored.length) {
      return 0;
    }
    const interpreted = await this.reports
      .createQueryBuilder('r')
      .select('r.assessmentId', 'assessmentId')
      .where('r.assessmentId IN (:...ids)', { ids: scored.map((item) => item.assessmentId) })
      .andWhere('r.interpretedAt IS NOT NULL')
      .getRawMany<{ assessmentId: string }>();
    const interpretedIds = new Set(interpreted.map((row) => row.assessmentId));
    return scored.filter((item) => !interpretedIds.has(item.assessmentId)).length;
  }

  private async pendingReports(counselorId: string) {
    const scored = await this.assessments.find({
      where: { counselorId, status: 'scored' },
      order: { submittedAt: 'DESC' },
      take: 20,
    });
    if (!scored.length) {
      return [];
    }
    const reports = await this.reports.find({
      where: { assessmentId: In(scored.map((item) => item.assessmentId)), interpretedAt: IsNull() },
      order: { createdAt: 'DESC' },
      take: 10,
    });
    return reports.map((report) => ({
      reportId: report.reportId,
      assessmentId: report.assessmentId,
      riskLevel: report.riskLevel,
      createdAt: report.createdAt,
    }));
  }

  private buildTrend(
    from: Date,
    days: number,
    orders: Array<Pick<BizOrder, 'paidAt' | 'payAmountCent'>>,
    assessments: Array<Pick<BizAssessment, 'createdAt'>>,
  ) {
    const bucket = new Map<string, { paidOrders: number; paidAmountCent: number; assessments: number }>();
    for (let index = 0; index < days; index += 1) {
      bucket.set(formatDate(addDays(from, index)), { paidOrders: 0, paidAmountCent: 0, assessments: 0 });
    }
    for (const order of orders) {
      if (!order.paidAt) {
        continue;
      }
      const row = bucket.get(formatDate(order.paidAt));
      if (row) {
        row.paidOrders += 1;
        row.paidAmountCent += order.payAmountCent;
      }
    }
    for (const assessment of assessments) {
      const row = bucket.get(formatDate(assessment.createdAt));
      if (row) {
        row.assessments += 1;
      }
    }
    return [...bucket.entries()].map(([date, value]) => ({ date, ...value }));
  }
}
