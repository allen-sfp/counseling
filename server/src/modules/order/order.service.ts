import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { normalizePage, pageResult, PageResult } from '../../common/utils/page.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizAttribution } from '../../database/entities/business-growth.entities';
import {
  BizOrder,
  BizPayment,
  BizRefund,
  BizServiceOffering,
  BizSku,
} from '../../database/entities/business-order.entities';
import { BizAppointment, BizScheduleSlot } from '../../database/entities/business-schedule.entities';
import { AuditService } from '../audit/audit.service';
import { AssessmentService } from '../assessment/assessment.service';
import { GrowthService } from '../growth/growth.service';
import { MarketingService } from '../marketing/marketing.service';
import { NotificationService } from '../shared/notification.service';
import {
  CreateOrderDto,
  ListOrdersQueryDto,
  ListRefundsQueryDto,
  PayCallbackDto,
  RefundApplyDto,
  RefundReviewDto,
} from './order.dto';

/** 平台抽成比例：20%（G5 分账口径一致） */
export const PLATFORM_FEE_RATE = 0.2;
/** 待支付订单有效期（分钟） */
const ORDER_TTL_MINUTES = 30;
/** 售后期（天） */
const REFUND_WINDOW_DAYS = 7;

@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);

  constructor(
    @InjectRepository(BizOrder) private readonly orders: Repository<BizOrder>,
    @InjectRepository(BizSku) private readonly skus: Repository<BizSku>,
    @InjectRepository(BizPayment) private readonly payments: Repository<BizPayment>,
    @InjectRepository(BizRefund) private readonly refunds: Repository<BizRefund>,
    @InjectRepository(BizServiceOffering) private readonly offerings: Repository<BizServiceOffering>,
    @InjectRepository(BizAppointment) private readonly appointments: Repository<BizAppointment>,
    @InjectRepository(BizScheduleSlot) private readonly slots: Repository<BizScheduleSlot>,
    @InjectRepository(BizCounselor) private readonly counselors: Repository<BizCounselor>,
    @InjectRepository(BizAttribution) private readonly attributions: Repository<BizAttribution>,
    private readonly assessment: AssessmentService,
    private readonly growth: GrowthService,
    private readonly marketing: MarketingService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  // ---------------- 商品与下单 ----------------

  async listSkus(): Promise<BizSku[]> {
    return this.skus.find({ where: { status: 'active' }, order: { sort: 'ASC' } });
  }

  /** 下单：幂等键唯一；价格服务端锁定（不信任前端） */
  async create(dto: CreateOrderDto, principal: AuthPrincipal, meta: RequestMeta): Promise<BizOrder> {
    const duplicated = await this.orders.findOne({ where: { idempotencyKey: dto.idempotencyKey } });
    if (duplicated) {
      if (duplicated.userId !== principal.sub) {
        throw new BusinessException(ErrorCode.ORDER_DUPLICATE, '幂等键冲突', 409);
      }
      return duplicated;
    }
    if (!dto.skuId && !dto.offeringId) {
      throw new BusinessException(ErrorCode.PARAM_MISSING, '请选择要购买的商品或服务', 400);
    }
    const attribution = await this.attributions.findOne({ where: { userId: principal.sub } });
    let title: string;
    let amountCent: number;
    let skuId: string;
    let skuType: BizOrder['skuType'];
    let tenantId = '';
    let counselorId: string | null = null;
    let refType: string | null = null;
    let refId: string | null = null;

    if (dto.skuId) {
      const sku = await this.skus.findOne({ where: { skuId: dto.skuId } });
      if (!sku || sku.status !== 'active') {
        throw new BusinessException(ErrorCode.SKU_NOT_FOUND, '商品不存在或已下架', 404);
      }
      title = sku.name;
      amountCent = sku.priceCent;
      skuId = sku.skuId;
      skuType = sku.type;
      if (sku.type === 'assessment') {
        refType = dto.reportId ? 'report' : 'scale';
        refId = dto.reportId ?? sku.refId;
      }
    } else {
      const offering = await this.offerings.findOne({ where: { offeringId: dto.offeringId } });
      if (!offering || offering.status !== 'approved') {
        throw new BusinessException(ErrorCode.SKU_NOT_FOUND, '服务不存在或未上架', 404);
      }
      title = offering.title;
      amountCent = offering.priceCent;
      skuId = 'OFFERING';
      skuType = 'service';
      tenantId = offering.tenantId;
      counselorId = offering.counselorId;
      refType = 'offering';
      refId = offering.offeringId;
    }

    const discountCent = dto.marketingCode
      ? await this.marketingDiscount(dto.marketingCode, principal.sub, amountCent)
      : 0;
    const order = await this.orders.save(
      this.orders.create({
        orderId: generateId(IdPrefix.order),
        orderNo: this.nextOrderNo(),
        userId: principal.sub,
        tenantId,
        counselorId,
        skuId,
        skuType,
        title,
        amountCent,
        discountCent,
        payAmountCent: amountCent - discountCent,
        status: 'pending_payment',
        idempotencyKey: dto.idempotencyKey,
        channelId: attribution?.channelId ?? null,
        marketingCode: dto.marketingCode ?? null,
        refType,
        refId,
        expireAt: new Date(Date.now() + ORDER_TTL_MINUTES * 60_000),
        remark: dto.remark ?? null,
      }),
    );
    await this.audit.record({
      actor: principal.sub,
      action: 'order.created',
      result: 'success',
      tenantId: principal.tid,
      target: order.orderId,
      after: { amountCent, skuType, title },
      ...meta,
    });
    return order;
  }

  /** 预约下单（Z4 调用）：金额与归属由服务端锁定 */
  async createForAppointment(input: {
    userId: string;
    appointmentId: string;
    counselorId: string;
    tenantId: string;
    title: string;
    amountCent: number;
    idempotencyKey: string;
  }): Promise<BizOrder> {
    const duplicated = await this.orders.findOne({ where: { idempotencyKey: input.idempotencyKey } });
    if (duplicated) {
      return duplicated;
    }
    return this.orders.save(
      this.orders.create({
        orderId: generateId(IdPrefix.order),
        orderNo: this.nextOrderNo(),
        userId: input.userId,
        tenantId: input.tenantId,
        counselorId: input.counselorId,
        skuId: 'APPOINTMENT',
        skuType: 'service',
        title: input.title,
        amountCent: input.amountCent,
        discountCent: 0,
        payAmountCent: input.amountCent,
        status: 'pending_payment',
        idempotencyKey: input.idempotencyKey,
        refType: 'appointment',
        refId: input.appointmentId,
        expireAt: new Date(Date.now() + ORDER_TTL_MINUTES * 60_000),
      }),
    );
  }

  async myOrders(principal: AuthPrincipal, query: ListOrdersQueryDto): Promise<PageResult<BizOrder>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.orders.createQueryBuilder('o').where('o.userId = :userId', { userId: principal.sub });
    if (query.status) {
      qb.andWhere('o.status = :status', { status: query.status });
    }
    const [items, total] = await qb
      .orderBy('o.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async detail(orderId: string, principal: AuthPrincipal): Promise<BizOrder & { payments: BizPayment[]; refunds: BizRefund[] }> {
    const order = await this.orders.findOne({ where: { orderId } });
    if (!order) {
      throw new BusinessException(ErrorCode.ORDER_NOT_FOUND, '订单不存在', 404);
    }
    if (order.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权查看该订单', 403);
    }
    return {
      ...order,
      payments: await this.payments.find({ where: { orderId }, order: { createdAt: 'DESC' } }),
      refunds: await this.refunds.find({ where: { orderId }, order: { createdAt: 'DESC' } }),
    };
  }

  async cancel(orderId: string, principal: AuthPrincipal, meta: RequestMeta): Promise<BizOrder> {
    const order = await this.orders.findOne({ where: { orderId } });
    if (!order) {
      throw new BusinessException(ErrorCode.ORDER_NOT_FOUND, '订单不存在', 404);
    }
    if (order.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权操作该订单', 403);
    }
    if (order.status !== 'pending_payment') {
      throw new BusinessException(ErrorCode.ORDER_STATUS_INVALID, '仅待支付订单可取消', 409);
    }
    order.status = 'cancelled';
    order.closedAt = new Date();
    await this.orders.save(order);
    await this.releaseAppointment(order);
    await this.audit.record({
      actor: principal.sub,
      action: 'order.cancelled',
      result: 'success',
      tenantId: principal.tid,
      target: orderId,
      ...meta,
    });
    return order;
  }

  // ---------------- 支付（mock_wechat） ----------------

  /** 发起支付：返回收银台参数；重复调用复用未支付的流水 */
  async createPayment(
    orderId: string,
    principal: AuthPrincipal,
  ): Promise<{ paymentId: string; outTradeNo: string; amountCent: number; provider: string; payParams: Record<string, string> }> {
    const order = await this.orders.findOne({ where: { orderId, userId: principal.sub } });
    if (!order) {
      throw new BusinessException(ErrorCode.ORDER_NOT_FOUND, '订单不存在', 404);
    }
    if (order.status !== 'pending_payment') {
      throw new BusinessException(ErrorCode.ORDER_STATUS_INVALID, '订单不是待支付状态', 409);
    }
    if (order.expireAt && order.expireAt.getTime() < Date.now()) {
      throw new BusinessException(ErrorCode.ORDER_STATUS_INVALID, '订单已超时，请重新下单', 410);
    }
    let payment = await this.payments.findOne({ where: { orderId, status: 'pending' } });
    if (!payment) {
      payment = await this.payments.save(
        this.payments.create({
          paymentId: generateId(IdPrefix.payment),
          orderId,
          orderNo: order.orderNo,
          provider: 'mock_wechat',
          outTradeNo: `${order.orderNo}${Math.floor(Math.random() * 900 + 100)}`,
          amountCent: order.payAmountCent,
          status: 'pending',
        }),
      );
    }
    return {
      paymentId: payment.paymentId,
      outTradeNo: payment.outTradeNo,
      amountCent: payment.amountCent,
      provider: payment.provider,
      payParams: {
        appId: 'wx_mock_appid',
        timeStamp: String(Math.floor(Date.now() / 1000)),
        nonceStr: generateId('', 16),
        package: `prepay_id=mock_${payment.paymentId}`,
        signType: 'RSA',
        paySign: 'MOCK_SIGNATURE',
      },
    };
  }

  /** 支付回调：验金额、幂等、履约（C3） */
  async payCallback(dto: PayCallbackDto, meta: RequestMeta): Promise<{ received: boolean }> {
    const payment = await this.payments.findOne({ where: { outTradeNo: dto.outTradeNo } });
    if (!payment) {
      this.logger.warn(`支付回调找不到流水 outTradeNo=${dto.outTradeNo}`);
      return { received: false };
    }
    if (payment.status === 'success') {
      return { received: true };
    }
    if (!dto.success) {
      payment.status = 'failed';
      payment.raw = (dto.raw ?? null) as BizPayment['raw'];
      await this.payments.save(payment);
      return { received: true };
    }
    if (dto.amountCent !== payment.amountCent) {
      this.logger.error(`支付金额不一致 outTradeNo=${dto.outTradeNo} 期望=${payment.amountCent} 实际=${dto.amountCent}`);
      throw new BusinessException(ErrorCode.PAYMENT_FAILED, '支付金额与订单不一致', 400);
    }
    payment.status = 'success';
    payment.transactionId = dto.transactionId ?? null;
    payment.paidAt = new Date();
    payment.raw = (dto.raw ?? null) as BizPayment['raw'];
    await this.payments.save(payment);

    const order = await this.orders.findOne({ where: { orderId: payment.orderId } });
    if (!order) {
      return { received: true };
    }
    if (order.status === 'pending_payment' || order.status === 'closed') {
      order.status = 'paid';
      order.paidAt = new Date();
      order.closedAt = null;
      await this.orders.save(order);
      await this.fulfill(order, meta);
      await this.growth.linkOrder(order.userId, order.orderId, order.payAmountCent).catch((error: Error) => {
        this.logger.warn(`订单归因回写失败：${error.message}`);
      });
    }
    return { received: true };
  }

  /** 履约：解锁报告 / 确认预约 / 服务销量（支付成功即执行） */
  private async fulfill(order: BizOrder, meta: RequestMeta): Promise<void> {
    if (order.refType === 'appointment' && order.refId) {
      const appointment = await this.appointments.findOne({ where: { appointmentId: order.refId } });
      if (appointment && appointment.status === 'pending') {
        appointment.status = 'confirmed';
        await this.appointments.save(appointment);
        const counselor = order.counselorId
          ? await this.counselors.findOne({ where: { counselorId: order.counselorId } })
          : null;
        await this.notifications.pushMany([
          {
            userId: order.userId,
            tenantId: order.tenantId,
            type: 'appointment_confirmed',
            title: '预约已确认',
            content: `你的预约（${appointment.startAt.toLocaleString('zh-CN')}）已确认，请准时参加`,
            refType: 'appointment',
            refId: appointment.appointmentId,
          },
          ...(counselor
            ? [
                {
                  userId: counselor.userId,
                  tenantId: order.tenantId,
                  type: 'appointment_new',
                  title: '有新的预约',
                  content: `新预约：${appointment.startAt.toLocaleString('zh-CN')}`,
                  refType: 'appointment',
                  refId: appointment.appointmentId,
                },
              ]
            : []),
        ]);
      }
    } else if (order.skuType === 'assessment') {
      if (order.refType === 'report' && order.refId) {
        await this.assessment.unlockReport(order.userId, order.refId);
      } else if (order.refType === 'scale' && order.refId) {
        await this.assessment.unlockLatestReport(order.userId, order.refId);
      } else {
        await this.assessment.unlockLatestReport(order.userId, null);
      }
    } else if (order.refType === 'offering' && order.refId) {
      await this.offerings.increment({ offeringId: order.refId }, 'salesCount', 1);
      if (order.counselorId) {
        await this.counselors.increment({ counselorId: order.counselorId }, 'orderCount', 1);
      }
    }
    order.status = 'fulfilled';
    order.fulfilledAt = new Date();
    await this.orders.save(order);
    await this.notifications.push({
      userId: order.userId,
      tenantId: order.tenantId,
      type: 'payment_success',
      title: '支付成功',
      content: `「${order.title}」已支付成功，权益已生效`,
      refType: 'order',
      refId: order.orderId,
    });
    await this.audit.record({
      actor: 'system',
      action: 'order.fulfilled',
      result: 'success',
      tenantId: order.tenantId,
      target: order.orderId,
      after: { status: 'fulfilled' },
      ...meta,
    });
  }

  /** 订单关闭/取消后释放预约占用（定时任务复用） */
  async releaseAppointment(order: BizOrder): Promise<void> {
    if (order.refType !== 'appointment' || !order.refId) {
      return;
    }
    const appointment = await this.appointments.findOne({ where: { appointmentId: order.refId } });
    if (!appointment || appointment.status !== 'pending') {
      return;
    }
    appointment.status = 'cancelled';
    appointment.cancelReason = '订单超时未支付';
    appointment.canceledBy = 'system';
    appointment.releasedAt = new Date();
    await this.appointments.save(appointment);
    await this.slots
      .createQueryBuilder()
      .update()
      .set({ booked: () => 'GREATEST(booked - 1, 0)' })
      .where('slotId = :slotId', { slotId: appointment.slotId })
      .execute();
  }

  /** 按订单 ID 查询（供排班等模块跨域使用） */
  orderById(orderId: string): Promise<BizOrder | null> {
    return this.orders.findOne({ where: { orderId } });
  }

  /** 预约取消联动：关闭待支付订单（时段释放由排班模块负责） */
  async closeUnpaidAppointmentOrder(orderId: string): Promise<void> {
    const order = await this.orders.findOne({ where: { orderId } });
    if (order && order.status === 'pending_payment') {
      order.status = 'cancelled';
      order.closedAt = new Date();
      await this.orders.save(order);
    }
  }

  /** 预约取消联动退款：已支付订单直接生成待审批退款单（走 O3 审批） */
  async refundForAppointmentCancellation(
    orderId: string,
    reason: string,
    meta?: RequestMeta,
  ): Promise<BizRefund | null> {
    const order = await this.orders.findOne({ where: { orderId } });
    if (!order || (order.status !== 'paid' && order.status !== 'fulfilled')) {
      return null;
    }
    const exists = await this.refunds.findOne({ where: { orderId, status: 'pending' } });
    if (exists) {
      return exists;
    }
    const refund = await this.refunds.save(
      this.refunds.create({
        refundId: generateId(IdPrefix.refund),
        refundNo: this.nextOrderNo('RF'),
        orderId: order.orderId,
        orderNo: order.orderNo,
        userId: order.userId,
        tenantId: order.tenantId,
        amountCent: order.payAmountCent,
        reason: reason.slice(0, 512),
        status: 'pending',
        applicantRole: 'counselor',
      }),
    );
    order.status = 'refunding';
    await this.orders.save(order);
    await this.notifications.push({
      userId: order.userId,
      tenantId: order.tenantId,
      type: 'refund_pending',
      title: '预约取消退款申请已提交',
      content: `退款 ${(refund.amountCent / 100).toFixed(2)} 元待平台审核，审核后将原路退回`,
      refType: 'refund',
      refId: refund.refundId,
    });
    await this.audit.record({
      actor: 'system',
      action: 'refund.auto_created',
      result: 'success',
      tenantId: order.tenantId,
      target: refund.refundId,
      after: { orderId: order.orderId, amountCent: refund.amountCent, reason },
      ...(meta ?? {}),
    });
    return refund;
  }

  // ---------------- 退款（O3） ----------------

  async applyRefund(orderId: string, dto: RefundApplyDto, principal: AuthPrincipal, meta: RequestMeta): Promise<BizRefund> {
    const order = await this.orders.findOne({ where: { orderId } });
    if (!order) {
      throw new BusinessException(ErrorCode.ORDER_NOT_FOUND, '订单不存在', 404);
    }
    if (order.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权操作该订单', 403);
    }
    if (!['paid', 'fulfilled'].includes(order.status)) {
      throw new BusinessException(ErrorCode.ORDER_STATUS_INVALID, '该订单当前不可退款', 409);
    }
    if (order.paidAt && Date.now() - order.paidAt.getTime() > REFUND_WINDOW_DAYS * 24 * 3600_000) {
      throw new BusinessException(ErrorCode.ORDER_STATUS_INVALID, '已超过 7 天售后期', 409);
    }
    const existing = await this.refunds.findOne({ where: { orderId, status: 'pending' } });
    if (existing) {
      return existing;
    }
    const refund = await this.refunds.save(
      this.refunds.create({
        refundId: generateId(IdPrefix.refund),
        refundNo: this.nextOrderNo('RF'),
        orderId,
        orderNo: order.orderNo,
        userId: order.userId,
        tenantId: order.tenantId,
        amountCent: order.payAmountCent,
        reason: dto.reason,
        status: 'pending',
        applicantRole: 'client',
      }),
    );
    order.status = 'refunding';
    await this.orders.save(order);
    await this.audit.record({
      actor: principal.sub,
      action: 'refund.applied',
      result: 'success',
      tenantId: principal.tid,
      target: refund.refundId,
      after: { orderId, amountCent: refund.amountCent },
      ...meta,
    });
    return refund;
  }

  async myRefunds(principal: AuthPrincipal): Promise<BizRefund[]> {
    return this.refunds.find({ where: { userId: principal.sub }, order: { createdAt: 'DESC' }, take: 50 });
  }

  async adminRefunds(query: ListRefundsQueryDto): Promise<PageResult<BizRefund>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.refunds.createQueryBuilder('r');
    if (query.status) {
      qb.andWhere('r.status = :status', { status: query.status });
    }
    const [items, total] = await qb
      .orderBy('r.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async reviewRefund(
    refundId: string,
    action: 'approve' | 'reject',
    dto: RefundReviewDto,
    operator: AuthPrincipal,
    meta: RequestMeta,
  ): Promise<BizRefund> {
    const refund = await this.refunds.findOne({ where: { refundId } });
    if (!refund) {
      throw new BusinessException(ErrorCode.REFUND_NOT_FOUND, '退款申请不存在', 404);
    }
    if (refund.status !== 'pending') {
      throw new BusinessException(ErrorCode.REFUND_STATUS_INVALID, '该退款已处理', 409);
    }
    refund.reviewedBy = operator.sub;
    refund.reviewedAt = new Date();
    refund.reviewRemark = dto.remark ?? null;
    const order = await this.orders.findOne({ where: { orderId: refund.orderId } });

    if (action === 'reject') {
      refund.status = 'rejected';
      await this.refunds.save(refund);
      if (order) {
        order.status = order.fulfilledAt ? 'fulfilled' : 'paid';
        await this.orders.save(order);
      }
    } else {
      refund.status = 'processing';
      await this.refunds.save(refund);
      // mock 微信退款：视为即时成功；失败 3 次转人工
      try {
        refund.retryCount += 1;
        refund.status = 'success';
        refund.providerRefundId = `mock_refund_${refund.refundId}`;
        refund.refundedAt = new Date();
        await this.refunds.save(refund);
        if (order) {
          order.status = 'refunded';
          await this.orders.save(order);
          await this.releaseAppointment(order);
          await this.payments.update({ orderId: order.orderId, status: 'success' }, { status: 'refunded' });
          await this.notifications.push({
            userId: refund.userId,
            tenantId: refund.tenantId,
            type: 'refund_success',
            title: '退款已到账',
            content: `退款 ${(refund.amountCent / 100).toFixed(2)} 元已原路退回`,
            refType: 'refund',
            refId: refund.refundId,
          });
        }
      } catch (error) {
        refund.retryCount += 1;
        refund.status = refund.retryCount >= 3 ? 'manual' : 'approved';
        await this.refunds.save(refund);
        this.logger.error(`退款失败 refund=${refundId}：${(error as Error).message}`);
      }
    }
    await this.audit.record({
      actor: operator.sub,
      action: `refund.${action}`,
      result: 'success',
      tenantId: operator.tid,
      target: refundId,
      after: { status: refund.status, remark: dto.remark ?? null },
      ...meta,
    });
    return refund;
  }

  // ---------------- 运营端订单（O3） ----------------

  async adminList(query: ListOrdersQueryDto): Promise<PageResult<BizOrder>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.orders.createQueryBuilder('o');
    if (query.status) {
      qb.andWhere('o.status = :status', { status: query.status });
    }
    if (query.keyword) {
      qb.andWhere('(o.orderNo LIKE :kw OR o.userId = :exact OR o.title LIKE :kw)', {
        kw: `%${query.keyword}%`,
        exact: query.keyword,
      });
    }
    if (query.startDate && query.endDate) {
      qb.andWhere('o.createdAt BETWEEN :start AND :end', {
        start: `${query.startDate} 00:00:00`,
        end: `${query.endDate} 23:59:59`,
      });
    }
    const [items, total] = await qb
      .orderBy('o.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async adminDetail(orderId: string): Promise<BizOrder & { payments: BizPayment[]; refunds: BizRefund[] }> {
    const order = await this.orders.findOne({ where: { orderId } });
    if (!order) {
      throw new BusinessException(ErrorCode.ORDER_NOT_FOUND, '订单不存在', 404);
    }
    return {
      ...order,
      payments: await this.payments.find({ where: { orderId }, order: { createdAt: 'DESC' } }),
      refunds: await this.refunds.find({ where: { orderId }, order: { createdAt: 'DESC' } }),
    };
  }

  /** 订单导出（O3）：返回 CSV 文本，由前端触发下载 */
  async exportOrders(query: ListOrdersQueryDto): Promise<{ fileName: string; content: string }> {
    const range =
      query.startDate && query.endDate
        ? Between(new Date(`${query.startDate} 00:00:00`), new Date(`${query.endDate} 23:59:59`))
        : undefined;
    const rows = await this.orders.find({
      where: {
        ...(query.status ? { status: query.status as BizOrder['status'] } : {}),
        ...(range ? { createdAt: range } : {}),
      },
      order: { createdAt: 'DESC' },
      take: 5000,
    });
    const header = '订单号,标题,类型,金额(元),实付(元),状态,下单时间,支付时间';
    const lines = rows.map((row) =>
      [
        row.orderNo,
        `"${row.title.replace(/"/g, '""')}"`,
        row.skuType,
        (row.amountCent / 100).toFixed(2),
        (row.payAmountCent / 100).toFixed(2),
        row.status,
        row.createdAt.toISOString(),
        row.paidAt?.toISOString() ?? '',
      ].join(','),
    );
    return {
      fileName: `orders_${Date.now()}.csv`,
      content: [header, ...lines].join('\n'),
    };
  }

  /** 结算模块取数：周期内已履约订单 */
  async fulfilledBetween(start: Date, end: Date): Promise<BizOrder[]> {
    return this.orders.find({
      where: { status: 'fulfilled', paidAt: Between(start, end) },
      order: { paidAt: 'ASC' },
    });
  }

  /** 营销优惠：仅生效中配置参与；首单类型限未成交用户 */
  private async marketingDiscount(code: string, userId: string, amountCent: number): Promise<number> {
    const config = await this.marketing.findActiveByCode(code);
    if (!config) {
      return 0;
    }
    const rules = (config.rules ?? {}) as Record<string, unknown>;
    const minAmountCent = typeof rules.minAmountCent === 'number' ? rules.minAmountCent : 0;
    if (amountCent < minAmountCent) {
      return 0;
    }
    if (config.type === 'first_order') {
      const paidCount = await this.orders.count({ where: { userId, status: In(['paid', 'fulfilled']) } });
      if (paidCount > 0) {
        return 0;
      }
    }
    let discount = 0;
    if (typeof rules.discountCent === 'number') {
      discount = rules.discountCent;
    } else if (typeof rules.discountRate === 'number') {
      discount = Math.floor((amountCent * rules.discountRate) / 100);
    }
    return Math.max(0, Math.min(discount, amountCent));
  }

  private nextOrderNo(prefix = 'SO'): string {
    const now = new Date();
    const pad = (value: number, size = 2) => String(value).padStart(size, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(
      now.getMinutes(),
    )}${pad(now.getSeconds())}`;
    return `${prefix}${stamp}${pad(Math.floor(Math.random() * 9000) + 1000, 4)}`;
  }
}
