import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { generateId, IdPrefix } from '../../common/utils/id.util';
import { BizOrder, BizPayment } from '../../database/entities/business-order.entities';
import { BizQuizResult } from '../../database/entities/miniapp-quiz.entities';
import { VirtualPayNotifyDto, VirtualPayOrderDto } from './quiz-virtual-pay.dto';

/**
 * v0.9 虚拟支付预留（报告深度解读解锁）。
 *
 * 阶段说明：个人主体无虚拟支付权限，本服务默认被 virtualPay.enabled=false 硬闸拦截，
 * 所有接口在关闭时直接抛错，前端不暴露任何入口。
 *
 * 企业/个体户开通虚拟支付商户号后，需完成：
 * 1. 下单改为调用微信虚拟支付 /xpay/ 创建订单接口，拿到 payToken 等参数下发前端；
 * 2. 前端用 wx.requestVirtualPayment 拉起（Android 微信支付 / iOS Apple 支付）；
 * 3. 发货以平台推送 + 轮询查单为准（success 回调可能丢失），见 deliver() 的幂等实现；
 * 4. 配置小程序简称（iOS Apple 支付 display name 要求）。
 *
 * 硬约束：金额服务端锁定、同订单发货幂等、已解锁不重复建单、个人主体永不暴露。
 */
@Injectable()
export class QuizVirtualPayService {
  private readonly logger = new Logger(QuizVirtualPayService.name);
  /** 深度解读解锁价（分），服务端常量 */
  private static readonly REPORT_PRICE_CENT = 990;
  private static readonly ORDER_TTL_MINUTES = 15;

  constructor(
    @InjectRepository(BizOrder)
    private readonly orders: Repository<BizOrder>,
    @InjectRepository(BizPayment)
    private readonly payments: Repository<BizPayment>,
    @InjectRepository(BizQuizResult)
    private readonly results: Repository<BizQuizResult>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  /** 能力硬闸：个人主体或未开通虚拟支付时，任何接口都不可用 */
  private assertEnabled(): void {
    const mode = this.config.get<'personal' | 'business'>('compliance.mode') ?? 'personal';
    const enabled = this.config.get<boolean>('virtualPay.enabled') ?? false;
    if (mode !== 'business' || !enabled) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '虚拟支付未开通', 403);
    }
  }

  private nextOrderNo(): string {
    return `VP${Date.now()}${generateId('', 4)}`;
  }

  /**
   * 下单：校验报告归属/解锁状态，幂等建单，金额服务端锁定。
   * 预留阶段 payParams 为占位（provider=virtual_wechat），接真实商户号后替换为 /xpay/ 下单返回。
   */
  async createOrder(dto: VirtualPayOrderDto, principal: AuthPrincipal) {
    this.assertEnabled();
    const result = await this.results.findOne({ where: { reportId: dto.reportId } });
    if (!result) {
      throw new BusinessException(ErrorCode.REPORT_NOT_FOUND, '报告不存在', 404);
    }
    if (result.userId && result.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权购买该报告', 403);
    }
    // 已解锁（含普通支付/额度）不再重复售卖
    if (result.unlockStatus !== 'basic') {
      return {
        orderNo: null,
        outTradeNo: null,
        amountCent: 0,
        provider: 'virtual_wechat',
        status: 'already_unlocked',
        payParams: null,
        reportId: result.reportId,
      };
    }
    const dup = await this.orders.findOne({ where: { idempotencyKey: dto.idempotencyKey } });
    if (dup) {
      if (dup.userId !== principal.sub) {
        throw new BusinessException(ErrorCode.ORDER_DUPLICATE, '幂等键冲突', 409);
      }
      return this.toView(dup);
    }

    const amountCent = QuizVirtualPayService.REPORT_PRICE_CENT;
    const order = await this.orders.save(
      this.orders.create({
        orderId: generateId(IdPrefix.order),
        orderNo: this.nextOrderNo(),
        userId: principal.sub,
        tenantId: result.tenantId || principal.tid || 'platform',
        counselorId: null,
        skuId: 'REPORT_UNLOCK_VIRTUAL',
        skuType: 'assessment',
        title: '心理测试完整报告（虚拟支付）',
        amountCent,
        discountCent: 0,
        payAmountCent: amountCent,
        status: 'pending_payment',
        idempotencyKey: dto.idempotencyKey,
        refType: 'report',
        refId: result.reportId,
        expireAt: new Date(Date.now() + QuizVirtualPayService.ORDER_TTL_MINUTES * 60_000),
      }),
    );
    await this.payments.save(
      this.payments.create({
        paymentId: generateId(IdPrefix.payment),
        orderId: order.orderId,
        orderNo: order.orderNo,
        provider: 'virtual_wechat',
        outTradeNo: order.orderNo,
        transactionId: null,
        amountCent,
        status: 'pending',
        raw: { channel: 'virtual_payment_reserved' },
      }),
    );
    this.logger.log(`[virtual-pay] 预留下单 ${order.orderNo} 报告 ${dto.reportId}`);
    // 真实接入后：此处调用微信虚拟支付下单 API，返回 { payToken, sign, ... } 供 requestVirtualPayment 使用
    return {
      orderNo: order.orderNo,
      outTradeNo: order.orderNo,
      amountCent,
      provider: 'virtual_wechat',
      status: 'pending_payment',
      payParams: null, // 预留：未接商户号，暂无可用支付参数
      reportId: result.reportId,
      reserved: true, // 明确标识这是预留订单，前端不得拉起真实支付
    };
  }

  /** 查询订单状态（前端轮询兜底） */
  async queryOrder(no: string, principal: AuthPrincipal) {
    this.assertEnabled();
    const order = await this.orders.findOne({ where: { orderNo: no } });
    if (!order || order.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.ORDER_NOT_FOUND, '订单不存在', 404);
    }
    const payment = await this.payments.findOne({ where: { orderId: order.orderId } });
    return {
      orderNo: order.orderNo,
      outTradeNo: payment?.outTradeNo ?? order.orderNo,
      amountCent: order.payAmountCent,
      provider: payment?.provider ?? 'virtual_wechat',
      status: order.status,
      paid: order.status === 'paid' || order.status === 'fulfilled',
      unlocked: order.status === 'fulfilled',
      reportId: order.refId,
      payParams: null,
    };
  }

  /**
   * 发货：平台推送 + 轮询查单都调用这里；以 outTradeNo 幂等，重复回调不重复解锁。
   * 接入真实商户号后，controller 需先校验微信签名再调用本方法。
   */
  async deliver(dto: VirtualPayNotifyDto) {
    this.assertEnabled();
    const payment = await this.payments.findOne({ where: { outTradeNo: dto.outTradeNo } });
    if (!payment) {
      throw new BusinessException(ErrorCode.ORDER_NOT_FOUND, '支付单不存在', 404);
    }
    // 金额校验：防止篡改
    if (dto.amountCent !== undefined && dto.amountCent !== payment.amountCent) {
      this.logger.warn(`[virtual-pay] 金额不符 ${dto.outTradeNo}: ${dto.amountCent} != ${payment.amountCent}`);
      return { received: true, paid: false, reason: 'amount_mismatch' };
    }
    if (payment.status === 'success' || payment.status === 'refunded') {
      const order = await this.orders.findOne({ where: { orderId: payment.orderId } });
      return {
        received: true,
        paid: payment.status === 'success',
        unlocked: order?.status === 'fulfilled',
        idempotent: true,
        reportId: order?.refId ?? null,
      };
    }

    return this.dataSource.transaction(async (manager) => {
      const fresh = await manager.getRepository(BizPayment).findOne({ where: { paymentId: payment.paymentId } });
      if (!fresh || fresh.status === 'success') {
        return { received: true, paid: true, idempotent: true };
      }
      if (dto.status !== 'success') {
        fresh.status = dto.status === 'refunded' ? 'refunded' : 'failed';
        await manager.getRepository(BizPayment).save(fresh);
        return { received: true, paid: false, unlocked: false };
      }
      fresh.status = 'success';
      fresh.transactionId = dto.platformOrderId ?? null;
      fresh.paidAt = new Date();
      fresh.raw = { ...(fresh.raw ?? {}), channel: 'virtual_payment', notifiedAt: new Date().toISOString() };
      await manager.getRepository(BizPayment).save(fresh);

      const order = await manager.getRepository(BizOrder).findOne({ where: { orderId: fresh.orderId } });
      if (order && order.status !== 'fulfilled') {
        order.status = 'fulfilled';
        await manager.getRepository(BizOrder).save(order);
        if (order.refType === 'report' && order.refId) {
          const result = await manager.getRepository(BizQuizResult).findOne({ where: { reportId: order.refId } });
          if (result && result.unlockStatus !== 'paid') {
            result.unlockStatus = 'paid';
            await manager.getRepository(BizQuizResult).save(result);
          }
        }
      }
      this.logger.log(`[virtual-pay] 发货成功 ${dto.outTradeNo} 报告 ${order?.refId}`);
      return { received: true, paid: true, unlocked: true, idempotent: false, reportId: order?.refId ?? null };
    });
  }

  private async toView(order: BizOrder) {
    const payment = await this.payments.findOne({ where: { orderId: order.orderId } });
    return {
      orderNo: order.orderNo,
      outTradeNo: payment?.outTradeNo ?? order.orderNo,
      amountCent: order.payAmountCent,
      provider: payment?.provider ?? 'virtual_wechat',
      status: order.status,
      paid: order.status === 'paid' || order.status === 'fulfilled',
      unlocked: order.status === 'fulfilled',
      reportId: order.refId,
      payParams: null,
      reserved: true,
    };
  }
}
