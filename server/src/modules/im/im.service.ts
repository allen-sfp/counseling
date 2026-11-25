import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ComplianceService } from '../../common/compliance/compliance.service';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { CryptoService } from '../../common/security/crypto.service';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { normalizePage, pageResult, PageResult } from '../../common/utils/page.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { BizClientProfile, BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizOrder } from '../../database/entities/business-order.entities';
import { BizImMessage, BizImSession } from '../../database/entities/business-schedule.entities';
import { AuditService } from '../audit/audit.service';
import { CounselorResolver } from '../shared/counselor-resolver.service';
import { NotificationService } from '../shared/notification.service';
import {
  CreateImSessionDto,
  ListImMessagesQueryDto,
  ListImSessionsQueryDto,
  RiskMessagesQueryDto,
  SendImMessageDto,
} from './im.dto';

const CRISIS_MESSAGE =
  '如果你此刻有伤害自己的念头，请立即联系专业援助：全国心理援助热线 12356，或拨打 110 / 120 寻求紧急帮助。你并不孤单。';

export interface ImSessionView extends BizImSession {
  counselorName?: string;
  counselorAvatarUrl?: string | null;
  clientName?: string | null;
  clientProfileId?: string | null;
  clientRiskLevel?: string | null;
  lastMessage?: string | null;
}

export interface ImMessageView {
  messageId: string;
  sessionId: string;
  senderId: string;
  senderRole: BizImMessage['senderRole'];
  type: BizImMessage['type'];
  content: string;
  riskFlag: BizImMessage['riskFlag'];
  readAt: Date | null;
  createdAt: Date;
}

/**
 * IM 消息（C6/Z8）：
 * - 会话按咨询师+来访者唯一，订单支付前后均可沟通；
 * - 消息 AES-256-GCM 加密存储，读取即回执未读；
 * - 发送前做危机词检测，命中不阻断但标记高风险并通知咨询师。
 */
@Injectable()
export class ImService {
  private readonly logger = new Logger(ImService.name);

  constructor(
    @InjectRepository(BizImSession) private readonly sessions: Repository<BizImSession>,
    @InjectRepository(BizImMessage) private readonly messageRepo: Repository<BizImMessage>,
    @InjectRepository(BizCounselor) private readonly counselors: Repository<BizCounselor>,
    @InjectRepository(BizClientProfile) private readonly profiles: Repository<BizClientProfile>,
    @InjectRepository(BizOrder) private readonly orders: Repository<BizOrder>,
    private readonly resolver: CounselorResolver,
    private readonly compliance: ComplianceService,
    private readonly crypto: CryptoService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  // ---------------- 会话 ----------------

  /** C 端：进入与咨询师的会话（存在则复用，关闭则重新激活） */
  async ensureSession(dto: CreateImSessionDto, principal: AuthPrincipal, meta: RequestMeta): Promise<ImSessionView> {
    const counselor = await this.counselors.findOne({ where: { counselorId: dto.counselorId } });
    if (!counselor || (counselor.status !== 'active' && counselor.status !== 'approved')) {
      throw new BusinessException(ErrorCode.COUNSELOR_NOT_FOUND, '咨询师不存在或当前不可咨询', 404);
    }
    let orderId: string | null = null;
    if (dto.orderId) {
      const order = await this.orders.findOne({ where: { orderId: dto.orderId, userId: principal.sub } });
      if (!order) {
        throw new BusinessException(ErrorCode.ORDER_NOT_FOUND, '订单不存在', 404);
      }
      orderId = order.orderId;
    }
    let session = await this.sessions.findOne({
      where: { counselorId: counselor.counselorId, clientUserId: principal.sub },
    });
    if (session) {
      let changed = false;
      if (session.status === 'closed') {
        session.status = 'active';
        changed = true;
      }
      if (orderId && !session.orderId) {
        session.orderId = orderId;
        changed = true;
      }
      if (changed) {
        await this.sessions.save(session);
      }
    } else {
      session = await this.sessions.save(
        this.sessions.create({
          sessionId: generateId(IdPrefix.imSession),
          tenantId: counselor.tenantId,
          counselorId: counselor.counselorId,
          clientUserId: principal.sub,
          orderId,
          status: 'active',
        }),
      );
      await this.audit.record({
        actor: principal.sub,
        action: 'im.session_created',
        result: 'success',
        tenantId: counselor.tenantId,
        target: session.sessionId,
        after: { counselorId: counselor.counselorId },
        ...meta,
      });
    }
    return this.decorateSessions([session], 'client').then((items) => items[0]);
  }

  /** Z 端：咨询师主动发起会话 */
  async ensureCounselorSession(userId: string, principal: AuthPrincipal, meta: RequestMeta): Promise<ImSessionView> {
    const counselor = await this.resolver.require(principal);
    let session = await this.sessions.findOne({
      where: { counselorId: counselor.counselorId, clientUserId: userId },
    });
    if (session) {
      if (session.status === 'closed') {
        session.status = 'active';
        await this.sessions.save(session);
      }
    } else {
      session = await this.sessions.save(
        this.sessions.create({
          sessionId: generateId(IdPrefix.imSession),
          tenantId: counselor.tenantId,
          counselorId: counselor.counselorId,
          clientUserId: userId,
          orderId: null,
          status: 'active',
        }),
      );
      await this.audit.record({
        actor: principal.sub,
        action: 'im.session_created',
        result: 'success',
        tenantId: counselor.tenantId,
        target: session.sessionId,
        after: { userId },
        ...meta,
      });
    }
    return this.decorateSessions([session], 'counselor').then((items) => items[0]);
  }

  /** C 端会话列表（按最近消息排序） */
  async clientSessions(principal: AuthPrincipal): Promise<ImSessionView[]> {
    const sessions = await this.sessions.find({
      where: { clientUserId: principal.sub },
      order: { lastMessageAt: 'DESC', createdAt: 'DESC' },
      take: 50,
    });
    return this.decorateSessions(sessions, 'client');
  }

  /** Z 端会话列表 */
  async counselorSessions(principal: AuthPrincipal): Promise<ImSessionView[]> {
    const counselor = await this.resolver.require(principal);
    const sessions = await this.sessions.find({
      where: { counselorId: counselor.counselorId },
      order: { lastMessageAt: 'DESC', createdAt: 'DESC' },
      take: 50,
    });
    return this.decorateSessions(sessions, 'counselor');
  }

  /** 未读数：客户按 unread_client、咨询师按 unread_counselor 汇总 */
  async unreadCount(principal: AuthPrincipal, side: 'client' | 'counselor'): Promise<{ count: number }> {
    if (side === 'client') {
      const row = await this.sessions
        .createQueryBuilder('s')
        .select('COALESCE(SUM(s.unread_client), 0)', 'total')
        .where('s.clientUserId = :userId', { userId: principal.sub })
        .getRawOne<{ total: string }>();
      return { count: Number(row?.total ?? 0) };
    }
    const counselor = await this.resolver.require(principal);
    const row = await this.sessions
      .createQueryBuilder('s')
      .select('COALESCE(SUM(s.unread_counselor), 0)', 'total')
      .where('s.counselorId = :counselorId', { counselorId: counselor.counselorId })
      .getRawOne<{ total: string }>();
    return { count: Number(row?.total ?? 0) };
  }

  // ---------------- 消息 ----------------

  /** 拉取消息（倒序游标分页），读取即回执已读 */
  async messages(
    sessionId: string,
    query: ListImMessagesQueryDto,
    principal: AuthPrincipal,
    side: 'client' | 'counselor',
  ): Promise<{ items: ImMessageView[]; hasMore: boolean }> {
    const session = await this.requireSession(sessionId);
    await this.assertAccess(session, principal, side);
    const limit = query.limit ?? 20;
    const qb = this.messageRepo
      .createQueryBuilder('m')
      .addSelect('m.contentEnc')
      .where('m.sessionId = :sessionId', { sessionId });
    if (query.before) {
      const before = new Date(query.before);
      if (!Number.isNaN(before.getTime())) {
        qb.andWhere('m.createdAt < :before', { before });
      }
    }
    const rows = await qb.orderBy('m.createdAt', 'DESC').take(limit + 1).getMany();
    const hasMore = rows.length > limit;
    const items = rows
      .slice(0, limit)
      .reverse()
      .map((row) => this.toView(row));
    await this.clearUnread(session, side);
    return { items, hasMore };
  }

  /** 发送消息：加密落库、危机词标记、未读/最近消息更新 */
  async send(
    sessionId: string,
    dto: SendImMessageDto,
    principal: AuthPrincipal,
    side: 'client' | 'counselor',
    meta: RequestMeta,
  ): Promise<ImMessageView & { crisisNotice: string | null }> {
    const session = await this.requireSession(sessionId);
    await this.assertAccess(session, principal, side);
    if (session.status !== 'active') {
      throw new BusinessException(ErrorCode.IM_MESSAGE_BLOCKED, '会话已结束，无法发送消息', 409);
    }
    const content = dto.content.trim();
    if (!content) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '消息内容不能为空', 400);
    }
    const crisis = this.compliance.detectCrisis(content);
    const riskFlag: BizImMessage['riskFlag'] = {
      level: crisis.level,
      hits: crisis.hits,
    };
    const message = await this.messageRepo.save(
      this.messageRepo.create({
        messageId: generateId(IdPrefix.imMessage),
        sessionId: session.sessionId,
        senderId: principal.sub,
        senderRole: side === 'client' ? 'client' : 'counselor',
        type: dto.type ?? 'text',
        contentEnc: this.crypto.encrypt(content),
        riskFlag,
        readAt: null,
      }),
    );
    session.lastMessageAt = message.createdAt ?? new Date();
    if (side === 'client') {
      session.unreadCounselor += 1;
    } else {
      session.unreadClient += 1;
    }
    await this.sessions.save(session);

    if (riskFlag && riskFlag.level === 'high') {
      await this.notifyRisk(session, crisis.hits, meta, principal.sub);
    }
    return {
      ...this.toView(message, content),
      crisisNotice: riskFlag.level === 'high' && side === 'client' ? CRISIS_MESSAGE : null,
    };
  }

  /** 手动回执已读 */
  async markRead(sessionId: string, principal: AuthPrincipal, side: 'client' | 'counselor'): Promise<{ ok: true }> {
    const session = await this.requireSession(sessionId);
    await this.assertAccess(session, principal, side);
    await this.clearUnread(session, side);
    return { ok: true };
  }

  /** 咨询师结束会话 */
  async closeSession(sessionId: string, principal: AuthPrincipal, meta: RequestMeta): Promise<BizImSession> {
    const counselor = await this.resolver.require(principal);
    const session = await this.requireSession(sessionId);
    if (session.counselorId !== counselor.counselorId) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权操作该会话', 403);
    }
    if (session.status !== 'closed') {
      session.status = 'closed';
      await this.sessions.save(session);
      await this.messageRepo.save(
        this.messageRepo.create({
          messageId: generateId(IdPrefix.imMessage),
          sessionId: session.sessionId,
          senderId: 'system',
          senderRole: 'system',
          type: 'system',
          contentEnc: this.crypto.encrypt('本次会话已结束，如需继续咨询可重新发起'),
          riskFlag: null,
          readAt: null,
        }),
      );
      await this.notifications.push({
        userId: session.clientUserId,
        tenantId: session.tenantId,
        type: 'im_session_closed',
        title: '会话已结束',
        content: '咨询师已结束本次会话，如需继续可重新发起',
        refType: 'im_session',
        refId: session.sessionId,
      });
      await this.audit.record({
        actor: principal.sub,
        action: 'im.session_closed',
        result: 'success',
        tenantId: session.tenantId,
        target: session.sessionId,
        ...meta,
      });
    }
    return session;
  }

  // ---------------- 运营端（O2/O4 风险干预） ----------------

  async adminSessions(query: ListImSessionsQueryDto): Promise<PageResult<ImSessionView>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.sessions.createQueryBuilder('s');
    if (query.status) {
      qb.andWhere('s.status = :status', { status: query.status });
    }
    if (query.counselorId) {
      qb.andWhere('s.counselorId = :counselorId', { counselorId: query.counselorId });
    }
    const [rows, total] = await qb
      .orderBy('s.lastMessageAt', 'DESC')
      .addOrderBy('s.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    const items = await this.decorateSessions(rows, 'counselor');
    return pageResult(items, total, page, pageSize);
  }

  /** 危机消息列表：命中危机词的会话内容，运营跟进干预 */
  async riskMessages(query: RiskMessagesQueryDto): Promise<PageResult<Record<string, unknown>>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.messageRepo
      .createQueryBuilder('m')
      .addSelect('m.contentEnc')
      .where("JSON_UNQUOTE(JSON_EXTRACT(m.risk_flag, '$.level')) = 'high'");
    if (query.from) {
      qb.andWhere('m.createdAt >= :from', { from: new Date(`${query.from} 00:00:00`) });
    }
    if (query.to) {
      qb.andWhere('m.createdAt <= :to', { to: new Date(`${query.to} 23:59:59`) });
    }
    if (query.counselorId) {
      qb.andWhere(
        'm.sessionId IN (SELECT s.session_id FROM biz_im_session s WHERE s.counselor_id = :counselorId)',
        { counselorId: query.counselorId },
      );
    }
    const [rows, total] = await qb
      .orderBy('m.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    if (!rows.length) {
      return pageResult([], total, page, pageSize);
    }
    const sessionIds = [...new Set(rows.map((row) => row.sessionId))];
    const sessions = await this.sessions.find({ where: { sessionId: In(sessionIds) } });
    const sessionMap = new Map(sessions.map((item) => [item.sessionId, item]));
    const counselorIds = [...new Set(sessions.map((item) => item.counselorId))];
    const counselorMapRows = counselorIds.length
      ? await this.counselors.find({ where: { counselorId: In(counselorIds) } })
      : [];
    const counselorMap = new Map(counselorMapRows.map((item) => [item.counselorId, item]));
    const clientIds = [...new Set(sessions.map((item) => item.clientUserId))];
    const profileRows = counselorIds.length && clientIds.length
      ? await this.profiles
          .createQueryBuilder('p')
          .where('p.counselorId IN (:...counselorIds)', { counselorIds })
          .andWhere('p.userId IN (:...clientIds)', { clientIds })
          .getMany()
      : [];
    const profileMap = new Map(profileRows.map((item) => [`${item.counselorId}:${item.userId}`, item]));
    const items = rows.map((row) => {
      const session = sessionMap.get(row.sessionId);
      const counselor = session ? counselorMap.get(session.counselorId) : undefined;
      const profile = session ? profileMap.get(`${session.counselorId}:${session.clientUserId}`) : undefined;
      return {
        messageId: row.messageId,
        sessionId: row.sessionId,
        senderRole: row.senderRole,
        content: this.tryDecrypt(row.contentEnc),
        riskFlag: row.riskFlag,
        createdAt: row.createdAt,
        counselorId: session?.counselorId ?? null,
        counselorName: counselor?.realName ?? null,
        clientUserId: session?.clientUserId ?? null,
        clientName: profile?.name ?? null,
        clientRiskLevel: profile?.riskLevel ?? null,
      };
    });
    await this.audit.record({
      actor: 'system',
      action: 'im.risk_viewed',
      result: 'success',
      tenantId: '',
      target: `risk-messages:${page}`,
      after: { total },
    });
    return pageResult(items, total, page, pageSize);
  }

  // ---------------- 内部工具 ----------------

  private async notifyRisk(session: BizImSession, hits: string[], meta: RequestMeta, senderId: string): Promise<void> {
    try {
      const counselor = await this.counselors.findOne({ where: { counselorId: session.counselorId } });
      if (counselor) {
        await this.notifications.push({
          userId: counselor.userId,
          tenantId: session.tenantId,
          type: 'im_risk_alert',
          title: '风险预警：会话命中危机信号',
          content: `来访者消息命中「${hits.join('、')}」，请及时跟进并评估风险`,
          refType: 'im_session',
          refId: session.sessionId,
        });
      }
      await this.audit.record({
        actor: senderId,
        action: 'im.risk_detected',
        result: 'success',
        tenantId: session.tenantId,
        target: session.sessionId,
        after: { hits },
        ...meta,
      });
    } catch (error) {
      this.logger.warn(`风险预警通知失败 session=${session.sessionId}：${(error as Error).message}`);
    }
  }

  private async requireSession(sessionId: string): Promise<BizImSession> {
    const session = await this.sessions.findOne({ where: { sessionId } });
    if (!session) {
      throw new BusinessException(ErrorCode.IM_SESSION_NOT_FOUND, '会话不存在', 404);
    }
    return session;
  }

  private async assertAccess(
    session: BizImSession,
    principal: AuthPrincipal,
    side: 'client' | 'counselor',
  ): Promise<void> {
    if (side === 'client') {
      if (session.clientUserId !== principal.sub) {
        throw new BusinessException(ErrorCode.FORBIDDEN, '无权访问该会话', 403);
      }
      return;
    }
    const counselor = await this.resolver.require(principal);
    if (session.counselorId !== counselor.counselorId) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权访问该会话', 403);
    }
  }

  private async clearUnread(session: BizImSession, side: 'client' | 'counselor'): Promise<void> {
    const role = side === 'client' ? 'client' : 'counselor';
    await this.messageRepo
      .createQueryBuilder()
      .update()
      .set({ readAt: new Date() })
      .where('session_id = :sessionId AND sender_role != :role AND read_at IS NULL', {
        sessionId: session.sessionId,
        role,
      })
      .execute();
    if (side === 'client') {
      session.unreadClient = 0;
    } else {
      session.unreadCounselor = 0;
    }
    await this.sessions.save(session);
  }

  private async decorateSessions(sessions: BizImSession[], side: 'client' | 'counselor'): Promise<ImSessionView[]> {
    if (!sessions.length) {
      return [];
    }
    const counselorIds = [...new Set(sessions.map((item) => item.counselorId))];
    const counselors = await this.counselors.find({ where: { counselorId: In(counselorIds) } });
    const counselorMap = new Map(counselors.map((item) => [item.counselorId, item]));
    const clientIds = [...new Set(sessions.map((item) => item.clientUserId))];
    const profiles =
      side === 'counselor' && clientIds.length
        ? await this.profiles
            .createQueryBuilder('p')
            .where('p.counselorId IN (:...counselorIds)', { counselorIds })
            .andWhere('p.userId IN (:...clientIds)', { clientIds })
            .getMany()
        : [];
    const profileMap = new Map(profiles.map((item) => [`${item.counselorId}:${item.userId}`, item]));
    const previews = await this.lastMessagePreviews(sessions.map((item) => item.sessionId));
    return sessions.map((item) => {
      const counselor = counselorMap.get(item.counselorId);
      const profile = profileMap.get(`${item.counselorId}:${item.clientUserId}`);
      return {
        ...item,
        counselorName: counselor?.realName,
        counselorAvatarUrl: counselor?.avatarUrl ?? null,
        clientName: profile?.name ?? null,
        clientProfileId: profile?.profileId ?? null,
        clientRiskLevel: profile?.riskLevel ?? null,
        lastMessage: previews.get(item.sessionId) ?? null,
      };
    });
  }

  private async lastMessagePreviews(sessionIds: string[]): Promise<Map<string, string>> {
    if (!sessionIds.length) {
      return new Map();
    }
    const rows = await this.messageRepo
      .createQueryBuilder('m')
      .addSelect('m.contentEnc')
      .where('m.sessionId IN (:...sessionIds)', { sessionIds })
      .orderBy('m.createdAt', 'DESC')
      .take(300)
      .getMany();
    const previews = new Map<string, string>();
    for (const row of rows) {
      if (!previews.has(row.sessionId)) {
        const content = this.tryDecrypt(row.contentEnc);
        previews.set(row.sessionId, content.length > 60 ? `${content.slice(0, 60)}……` : content);
      }
    }
    return previews;
  }

  private toView(row: BizImMessage, plainContent?: string): ImMessageView {
    return {
      messageId: row.messageId,
      sessionId: row.sessionId,
      senderId: row.senderId,
      senderRole: row.senderRole,
      type: row.type,
      content: plainContent ?? this.tryDecrypt(row.contentEnc),
      riskFlag: row.riskFlag,
      readAt: row.readAt,
      createdAt: row.createdAt,
    };
  }

  private tryDecrypt(payload: Buffer | null | undefined): string {
    if (!payload) {
      return '';
    }
    try {
      return this.crypto.decrypt(payload);
    } catch (error) {
      this.logger.warn(`消息解密失败：${(error as Error).message}`);
      return '[内容解密失败]';
    }
  }
}
