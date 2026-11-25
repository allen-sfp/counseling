import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { BizClientProfile, BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizServiceOffering } from '../../database/entities/business-order.entities';
import { BizAppointment, BizScheduleSlot } from '../../database/entities/business-schedule.entities';
import { AuditService } from '../audit/audit.service';
import { OrderService } from '../order/order.service';
import { CounselorResolver } from '../shared/counselor-resolver.service';
import { NotificationService } from '../shared/notification.service';
import { TimelineService } from '../shared/timeline.service';
import {
  BatchCreateSlotsDto,
  CancelAppointmentDto,
  CompleteAppointmentDto,
  CreateSlotDto,
  ListAppointmentsQueryDto,
  ListSlotsQueryDto,
} from './schedule.dto';

/** 预约取消提前量（小时）：距开始不足则不可自助取消 */
export const APPOINTMENT_CANCEL_HOURS = 2;
/** 无上架服务时的默认预约价格（分） */
const DEFAULT_APPOINTMENT_PRICE_CENT = 29900;
/** 公开可选时段查询上限（条） */
const SLOT_LIST_LIMIT = 200;

export interface AppointmentView extends BizAppointment {
  counselorName?: string;
  counselorAvatarUrl?: string | null;
  counselorTitle?: string | null;
  clientName?: string;
  clientProfileId?: string | null;
  clientRiskLevel?: string | null;
  clientTags?: string[] | null;
}

/**
 * 排班与预约（G6/Z4）：
 * - 时段冲突校验（同咨询师时间重叠拒绝），支持按日期批量生成；
 * - 预约下单走交易模块（服务端锁价），支付成功由订单履约置为 confirmed；
 * - 取消预约自动释放时段并按订单状态联动退款/关单，双方站内通知。
 */
@Injectable()
export class ScheduleService {
  private readonly logger = new Logger(ScheduleService.name);

  constructor(
    @InjectRepository(BizScheduleSlot) private readonly slots: Repository<BizScheduleSlot>,
    @InjectRepository(BizAppointment) private readonly appointments: Repository<BizAppointment>,
    @InjectRepository(BizCounselor) private readonly counselors: Repository<BizCounselor>,
    @InjectRepository(BizServiceOffering) private readonly offerings: Repository<BizServiceOffering>,
    @InjectRepository(BizClientProfile) private readonly profiles: Repository<BizClientProfile>,
    private readonly resolver: CounselorResolver,
    private readonly orderService: OrderService,
    private readonly timeline: TimelineService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  // ---------------- 咨询师排班（Z4） ----------------

  /** 我的排班表（默认未来 14 天） */
  async mySlots(principal: AuthPrincipal, query: ListSlotsQueryDto): Promise<{ items: BizScheduleSlot[]; from: Date; to: Date }> {
    const counselor = await this.resolver.require(principal);
    const { from, to } = this.range(query);
    const qb = this.slots
      .createQueryBuilder('s')
      .where('s.counselorId = :counselorId', { counselorId: counselor.counselorId })
      .andWhere('s.startAt <= :to AND s.endAt >= :from', { from, to });
    if (query.onlyOpen === '1') {
      qb.andWhere('s.status = :open', { open: 'open' }).andWhere('s.booked < s.capacity');
    }
    const items = await qb.orderBy('s.startAt', 'ASC').take(SLOT_LIST_LIMIT).getMany();
    return { items, from, to };
  }

  /** 新建时段：同咨询师时间重叠直接拒绝 */
  async createSlot(dto: CreateSlotDto, principal: AuthPrincipal, meta: RequestMeta): Promise<BizScheduleSlot> {
    const counselor = await this.resolver.require(principal);
    const start = this.parseDate(dto.startAt, '开始时间不合法');
    const durationMin = dto.durationMin ?? 50;
    const end = dto.endAt ? this.parseDate(dto.endAt, '结束时间不合法') : new Date(start.getTime() + durationMin * 60_000);
    if (end.getTime() <= start.getTime()) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '结束时间必须晚于开始时间', 400);
    }
    if (start.getTime() <= Date.now()) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '时段开始时间必须晚于当前时间', 400);
    }
    if (await this.hasConflict(counselor.counselorId, start, end)) {
      throw new BusinessException(ErrorCode.SLOT_CONFLICT, '与已有排班时段重叠，请调整时间', 409);
    }
    const slot = await this.slots.save(
      this.slots.create({
        slotId: generateId(IdPrefix.slot),
        tenantId: counselor.tenantId,
        counselorId: counselor.counselorId,
        startAt: start,
        endAt: end,
        durationMin: Math.round((end.getTime() - start.getTime()) / 60_000),
        mode: dto.mode ?? 'video',
        capacity: 1,
        booked: 0,
        status: 'open',
      }),
    );
    await this.audit.record({
      actor: principal.sub,
      action: 'slot.created',
      result: 'success',
      tenantId: principal.tid,
      target: slot.slotId,
      after: { startAt: slot.startAt, endAt: slot.endAt, mode: slot.mode },
      ...meta,
    });
    return slot;
  }

  /** 按日期批量生成时段：逐片切分，冲突与已过期时段跳过 */
  async batchCreateSlots(
    dto: BatchCreateSlotsDto,
    principal: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<{ created: number; skipped: number }> {
    const counselor = await this.resolver.require(principal);
    if (!dto.dates.length || dto.dates.length > 31) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '请选择 1~31 个日期', 400);
    }
    const startMinutes = this.parseClock(dto.startTime);
    const endMinutes = this.parseClock(dto.endTime);
    if (endMinutes - startMinutes < 20) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, '结束时间需晚于开始时间至少 20 分钟', 400);
    }
    const durationMin = dto.durationMin ?? 50;
    const mode = dto.mode ?? 'video';
    let created = 0;
    let skipped = 0;
    for (const date of dto.dates) {
      const dayStart = this.parseDate(`${date} 00:00:00`, `日期不合法：${date}`).getTime();
      let cursor = dayStart + startMinutes * 60_000;
      const limit = dayStart + endMinutes * 60_000;
      while (cursor + durationMin * 60_000 <= limit) {
        const start = new Date(cursor);
        const end = new Date(cursor + durationMin * 60_000);
        cursor += durationMin * 60_000;
        if (start.getTime() <= Date.now() || (await this.hasConflict(counselor.counselorId, start, end))) {
          skipped += 1;
          continue;
        }
        await this.slots.save(
          this.slots.create({
            slotId: generateId(IdPrefix.slot),
            tenantId: counselor.tenantId,
            counselorId: counselor.counselorId,
            startAt: start,
            endAt: end,
            durationMin,
            mode,
            capacity: 1,
            booked: 0,
            status: 'open',
          }),
        );
        created += 1;
      }
    }
    await this.audit.record({
      actor: principal.sub,
      action: 'slot.batch_created',
      result: 'success',
      tenantId: principal.tid,
      target: `${dto.dates[0]}~${dto.dates[dto.dates.length - 1]}`,
      after: { created, skipped, durationMin, mode },
      ...meta,
    });
    return { created, skipped };
  }

  /** 关闭时段：已有生效预约时拒绝，需先协商改约 */
  async closeSlot(slotId: string, principal: AuthPrincipal, meta: RequestMeta): Promise<BizScheduleSlot> {
    const counselor = await this.resolver.require(principal);
    const slot = await this.requireOwnedSlot(slotId, counselor.counselorId);
    if (slot.status === 'closed') {
      return slot;
    }
    const active = await this.appointments.count({
      where: { slotId: slot.slotId, status: In(['pending', 'confirmed']) },
    });
    if (active > 0) {
      throw new BusinessException(ErrorCode.SLOT_CONFLICT, '该时段已有预约，请先与来访者协商改约', 409);
    }
    slot.status = 'closed';
    await this.slots.save(slot);
    await this.audit.record({
      actor: principal.sub,
      action: 'slot.closed',
      result: 'success',
      tenantId: principal.tid,
      target: slot.slotId,
      ...meta,
    });
    return slot;
  }

  // ---------------- C 端可约时段与预约（C3/Z4） ----------------

  /** 公开可约时段（无需登录） */
  async publicSlots(query: ListSlotsQueryDto): Promise<BizScheduleSlot[]> {
    if (!query.counselorId) {
      throw new BusinessException(ErrorCode.PARAM_MISSING, '请指定咨询师', 400);
    }
    const now = new Date();
    const qb = this.slots
      .createQueryBuilder('s')
      .where('s.counselorId = :counselorId', { counselorId: query.counselorId })
      .andWhere('s.status = :open', { open: 'open' })
      .andWhere('s.startAt > :now', { now })
      .andWhere('s.booked < s.capacity');
    if (query.from) {
      qb.andWhere('s.startAt >= :from', { from: this.parseDate(query.from, '开始日期不合法') });
    }
    if (query.to) {
      qb.andWhere('s.startAt <= :to', { to: this.endOfDay(query.to) });
    }
    return qb.orderBy('s.startAt', 'ASC').take(SLOT_LIST_LIMIT).getMany();
  }

  /** 预约下单：原子占用时段，生成待支付订单（幂等键防重复） */
  async book(
    dto: { slotId: string; idempotencyKey: string },
    principal: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<{ appointment: BizAppointment; orderId: string; payAmountCent: number; duplicated: boolean }> {
    const slot = await this.slots.findOne({ where: { slotId: dto.slotId } });
    if (!slot) {
      throw new BusinessException(ErrorCode.SLOT_NOT_FOUND, '时段不存在', 404);
    }
    // 同一来访者同时段重复提交：直接返回已有预约
    const duplicated = await this.appointments.findOne({
      where: { userId: principal.sub, slotId: slot.slotId, status: In(['pending', 'confirmed']) },
    });
    if (duplicated) {
      const existingOrder = duplicated.orderId ? await this.orderService.orderById(duplicated.orderId) : null;
      return {
        appointment: duplicated,
        orderId: duplicated.orderId ?? '',
        payAmountCent: existingOrder?.payAmountCent ?? 0,
        duplicated: true,
      };
    }
    if (slot.startAt.getTime() <= Date.now()) {
      throw new BusinessException(ErrorCode.SLOT_CONFLICT, '该时段已过期，请选择其他时段', 409);
    }
    if (slot.status !== 'open' || slot.booked >= slot.capacity) {
      throw new BusinessException(ErrorCode.SLOT_FULL, '该时段已被约满，请选择其他时段', 409);
    }
    // 原子占位：并发下只有一个请求能成功
    const occupied = await this.slots
      .createQueryBuilder()
      .update()
      .set({
        booked: () => 'booked + 1',
        status: () => "CASE WHEN booked + 1 >= capacity THEN 'full' ELSE status END",
      })
      .where('slot_id = :slotId AND status = :open AND booked < capacity', { slotId: slot.slotId, open: 'open' })
      .execute();
    if (!occupied.affected) {
      throw new BusinessException(ErrorCode.SLOT_FULL, '该时段已被约满，请选择其他时段', 409);
    }

    const counselor = await this.counselors.findOne({ where: { counselorId: slot.counselorId } });
    const offering = await this.offerings.findOne({
      where: { counselorId: slot.counselorId, status: 'approved', type: 'single' },
      order: { salesCount: 'DESC' },
    });
    const amountCent = offering?.priceCent ?? DEFAULT_APPOINTMENT_PRICE_CENT;
    const modeLabel = slot.mode === 'video' ? '视频' : slot.mode === 'voice' ? '语音' : '文字';
    const title = `${offering?.title ?? '心理咨询'}（${modeLabel} · ${slot.durationMin} 分钟）`;

    let appointment: BizAppointment | null = null;
    try {
      appointment = await this.appointments.save(
        this.appointments.create({
          appointmentId: generateId(IdPrefix.appointment),
          orderId: null,
          slotId: slot.slotId,
          userId: principal.sub,
          tenantId: slot.tenantId,
          counselorId: slot.counselorId,
          startAt: slot.startAt,
          endAt: slot.endAt,
          mode: slot.mode,
          status: 'pending',
          roomId: `room_${generateId('', 10)}`,
        }),
      );
      const order = await this.orderService.createForAppointment({
        userId: principal.sub,
        appointmentId: appointment.appointmentId,
        counselorId: slot.counselorId,
        tenantId: slot.tenantId,
        title,
        amountCent,
        idempotencyKey: dto.idempotencyKey,
      });
      appointment.orderId = order.orderId;
      await this.appointments.save(appointment);
      if (counselor) {
        await this.notifications.push({
          userId: counselor.userId,
          tenantId: slot.tenantId,
          type: 'appointment_created',
          title: '收到新的预约',
          content: `${this.formatTime(slot.startAt)} ${title}，等待来访者支付`,
          refType: 'appointment',
          refId: appointment.appointmentId,
        });
      }
      await this.audit.record({
        actor: principal.sub,
        action: 'appointment.created',
        result: 'success',
        tenantId: slot.tenantId,
        target: appointment.appointmentId,
        after: { slotId: slot.slotId, orderId: order.orderId, amountCent },
        ...meta,
      });
      return { appointment, orderId: order.orderId, payAmountCent: order.payAmountCent, duplicated: false };
    } catch (error) {
      // 订单创建失败则回滚占位与预约，避免时段被吞
      await this.slots
        .createQueryBuilder()
        .update()
        .set({
          booked: () => 'GREATEST(booked - 1, 0)',
          status: () => "CASE WHEN status = 'full' THEN 'open' ELSE status END",
        })
        .where('slot_id = :slotId', { slotId: slot.slotId })
        .execute();
      if (appointment) {
        await this.appointments.delete({ appointmentId: appointment.appointmentId });
      }
      throw error;
    }
  }

  /** 我的预约（C 端） */
  async myAppointments(principal: AuthPrincipal): Promise<AppointmentView[]> {
    const items = await this.appointments.find({
      where: { userId: principal.sub },
      order: { startAt: 'DESC' },
      take: 100,
    });
    const counselorIds = [...new Set(items.map((item) => item.counselorId))];
    const counselors = counselorIds.length
      ? await this.counselors.find({ where: { counselorId: In(counselorIds) } })
      : [];
    const map = new Map(counselors.map((item) => [item.counselorId, item]));
    return items.map((item) => {
      const counselor = map.get(item.counselorId);
      return {
        ...item,
        counselorName: counselor?.realName,
        counselorAvatarUrl: counselor?.avatarUrl ?? null,
        counselorTitle: counselor?.title ?? null,
      };
    });
  }

  /** 取消预约：释放时段、通知对方并联动订单（关单/退款） */
  async cancelAppointment(
    appointmentId: string,
    dto: CancelAppointmentDto,
    principal: AuthPrincipal,
    meta: RequestMeta,
    by: 'client' | 'counselor',
  ): Promise<BizAppointment> {
    const appointment = await this.appointments.findOne({ where: { appointmentId } });
    if (!appointment) {
      throw new BusinessException(ErrorCode.APPOINTMENT_NOT_FOUND, '预约不存在', 404);
    }
    if (appointment.status !== 'pending' && appointment.status !== 'confirmed') {
      throw new BusinessException(ErrorCode.APPOINTMENT_STATUS_INVALID, '该预约当前状态不可取消', 409);
    }
    if (by === 'client') {
      if (appointment.userId !== principal.sub) {
        throw new BusinessException(ErrorCode.FORBIDDEN, '无权操作该预约', 403);
      }
      const hours = (appointment.startAt.getTime() - Date.now()) / 3_600_000;
      if (hours < APPOINTMENT_CANCEL_HOURS) {
        throw new BusinessException(
          ErrorCode.APPOINTMENT_STATUS_INVALID,
          `距咨询开始不足 ${APPOINTMENT_CANCEL_HOURS} 小时，请联系咨询师协商改约`,
          409,
        );
      }
    } else {
      const counselor = await this.resolver.require(principal);
      if (appointment.counselorId !== counselor.counselorId) {
        throw new BusinessException(ErrorCode.FORBIDDEN, '无权操作该预约', 403);
      }
    }

    appointment.status = 'cancelled';
    appointment.cancelReason = dto.reason;
    appointment.canceledBy = by === 'client' ? `user:${principal.sub}` : `counselor:${appointment.counselorId}`;
    appointment.releasedAt = new Date();
    await this.appointments.save(appointment);
    await this.releaseSlot(appointment.slotId);

    // 订单联动：未支付关单，已支付生成待审批退款
    if (appointment.orderId) {
      await this.orderService.closeUnpaidAppointmentOrder(appointment.orderId);
      await this.orderService.refundForAppointmentCancellation(
        appointment.orderId,
        `预约取消：${dto.reason}`,
        meta,
      );
    }

    const counselor = await this.counselors.findOne({ where: { counselorId: appointment.counselorId } });
    if (by === 'client' && counselor) {
      await this.notifications.push({
        userId: counselor.userId,
        tenantId: appointment.tenantId,
        type: 'appointment_cancelled',
        title: '来访者取消了预约',
        content: `${this.formatTime(appointment.startAt)} 的预约已取消：${dto.reason}`,
        refType: 'appointment',
        refId: appointment.appointmentId,
      });
    }
    if (by === 'counselor') {
      await this.notifications.push({
        userId: appointment.userId,
        tenantId: appointment.tenantId,
        type: 'appointment_cancelled',
        title: '咨询师取消了预约',
        content: `${this.formatTime(appointment.startAt)} 的预约已取消，时段已释放：${dto.reason}`,
        refType: 'appointment',
        refId: appointment.appointmentId,
      });
    }
    await this.audit.record({
      actor: principal.sub,
      action: `appointment.cancelled_by_${by}`,
      result: 'success',
      tenantId: appointment.tenantId,
      target: appointment.appointmentId,
      after: { reason: dto.reason, slotId: appointment.slotId },
      ...meta,
    });
    return appointment;
  }

  // ---------------- 咨询师预约管理（Z1/Z4） ----------------

  /** 咨询师预约列表（含来访者档案摘要） */
  async counselorAppointments(principal: AuthPrincipal, query: ListAppointmentsQueryDto): Promise<AppointmentView[]> {
    const counselor = await this.resolver.require(principal);
    const qb = this.appointments
      .createQueryBuilder('a')
      .where('a.counselorId = :counselorId', { counselorId: counselor.counselorId });
    if (query.status) {
      qb.andWhere('a.status = :status', { status: query.status });
    }
    if (query.from) {
      qb.andWhere('a.startAt >= :from', { from: this.parseDate(query.from, '日期不合法') });
    }
    if (query.to) {
      qb.andWhere('a.startAt <= :to', { to: this.endOfDay(query.to) });
    }
    const items = await qb.orderBy('a.startAt', 'ASC').take(SLOT_LIST_LIMIT).getMany();
    const userIds = [...new Set(items.map((item) => item.userId))];
    const profiles = userIds.length
      ? await this.profiles.find({ where: { counselorId: counselor.counselorId, userId: In(userIds) } })
      : [];
    const map = new Map(profiles.map((item) => [item.userId, item]));
    return items.map((item) => {
      const profile = map.get(item.userId);
      return {
        ...item,
        clientName: profile?.name,
        clientProfileId: profile?.profileId ?? null,
        clientRiskLevel: profile?.riskLevel ?? null,
        clientTags: profile?.tags ?? null,
      };
    });
  }

  /** 咨询完成/爽约确认：写时间线并通知来访者 */
  async completeAppointment(
    appointmentId: string,
    dto: CompleteAppointmentDto,
    principal: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizAppointment> {
    const counselor = await this.resolver.require(principal);
    const appointment = await this.appointments.findOne({ where: { appointmentId } });
    if (!appointment) {
      throw new BusinessException(ErrorCode.APPOINTMENT_NOT_FOUND, '预约不存在', 404);
    }
    if (appointment.counselorId !== counselor.counselorId) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权操作该预约', 403);
    }
    if (appointment.status !== 'confirmed') {
      throw new BusinessException(ErrorCode.APPOINTMENT_STATUS_INVALID, '仅已确认的预约可标记完成', 409);
    }
    appointment.status = dto.result;
    await this.appointments.save(appointment);

    if (dto.result === 'completed') {
      counselor.orderCount += 1;
      await this.counselors.save(counselor);
      const profile = await this.profiles.findOne({
        where: { counselorId: appointment.counselorId, userId: appointment.userId },
      });
      if (profile) {
        profile.lastContactAt = new Date();
        await this.profiles.save(profile);
        await this.timeline.add({
          profileId: profile.profileId,
          tenantId: profile.tenantId,
          counselorId: appointment.counselorId,
          type: 'appointment',
          title: '咨询完成',
          content: dto.remark ?? `${this.formatTime(appointment.startAt)} 的咨询已完成`,
          refType: 'appointment',
          refId: appointment.appointmentId,
        });
      }
    }
    await this.notifications.push({
      userId: appointment.userId,
      tenantId: appointment.tenantId,
      type: dto.result === 'completed' ? 'appointment_completed' : 'appointment_no_show',
      title: dto.result === 'completed' ? '咨询已完成' : '预约爽约提醒',
      content:
        dto.result === 'completed'
          ? `${this.formatTime(appointment.startAt)} 的咨询已完成，感谢你的信任`
          : `${this.formatTime(appointment.startAt)} 的预约未到场，如有疑问请联系咨询师`,
      refType: 'appointment',
      refId: appointment.appointmentId,
    });
    await this.audit.record({
      actor: principal.sub,
      action: `appointment.${dto.result}`,
      result: 'success',
      tenantId: appointment.tenantId,
      target: appointment.appointmentId,
      after: { remark: dto.remark ?? null },
      ...meta,
    });
    return appointment;
  }

  // ---------------- 内部工具 ----------------

  private async requireOwnedSlot(slotId: string, counselorId: string): Promise<BizScheduleSlot> {
    const slot = await this.slots.findOne({ where: { slotId } });
    if (!slot) {
      throw new BusinessException(ErrorCode.SLOT_NOT_FOUND, '时段不存在', 404);
    }
    if (slot.counselorId !== counselorId) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权操作该时段', 403);
    }
    return slot;
  }

  private async hasConflict(counselorId: string, start: Date, end: Date): Promise<boolean> {
    const count = await this.slots
      .createQueryBuilder('s')
      .where('s.counselorId = :counselorId', { counselorId })
      .andWhere('s.status != :closed', { closed: 'closed' })
      .andWhere('s.startAt < :end AND s.endAt > :start', { start, end })
      .getCount();
    return count > 0;
  }

  private async releaseSlot(slotId: string): Promise<void> {
    await this.slots
      .createQueryBuilder()
      .update()
      .set({
        booked: () => 'GREATEST(booked - 1, 0)',
        status: () => "CASE WHEN status = 'full' THEN 'open' ELSE status END",
      })
      .where('slot_id = :slotId', { slotId })
      .execute();
  }

  private range(query: ListSlotsQueryDto): { from: Date; to: Date } {
    const from = query.from ? this.parseDate(`${query.from} 00:00:00`, '开始日期不合法') : new Date(new Date().setHours(0, 0, 0, 0));
    const to = query.to
      ? this.endOfDay(query.to)
      : new Date(from.getTime() + 14 * 24 * 3_600_000);
    return { from, to };
  }

  private endOfDay(date: string): Date {
    return this.parseDate(`${date} 23:59:59`, `日期不合法：${date}`);
  }

  private parseDate(value: string, message: string): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, message, 400);
    }
    return date;
  }

  private parseClock(value: string): number {
    const match = /^(\d{1,2}):(\d{2})$/.exec(value);
    if (!match) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, `时间格式不合法：${value}`, 400);
    }
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) {
      throw new BusinessException(ErrorCode.PARAM_INVALID, `时间格式不合法：${value}`, 400);
    }
    return hours * 60 + minutes;
  }

  private formatTime(date: Date): string {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
      date.getMinutes(),
    )}`;
  }
}
