import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { generateId, IdPrefix } from '../../common/utils/id.util';
import {
  BizOrder,
  BizPayment,
} from '../../database/entities/business-order.entities';
import { BizQuizResult } from '../../database/entities/miniapp-quiz.entities';
import { CreateReportOrderDto, RefundReportOrderDto } from './quiz-pay.dto';

/**
 * 报告买断 · mock 支付（T-55～T-62）。
 *
 * 阶段说明：provider 固定 `mock_wechat`，`wx.requestPayment` 的 payParams 为模拟签名；
 * 前端「模拟支付成功/失败」按钮直接走 /g/payments/mock/confirm，等价替代微信回调。
 * 后续真实对接只需把 mock 确认/回调换成微信 v3 验签，orders/payments 表与履约逻辑不动。
 *
 * 硬约束：金额服务端锁定（分）、同订单回调幂等、高风险不进支付链路、已解锁不重复建单。
 */
@Injectable()
export class QuizPayService {
  private readonly logger = new Logger(QuizPayService.name);

  /** 完整报告买断价（分）：服务端常量，前端传参不可信 */
  private static readonly REPORT_PRICE_CENT = 990;
  /** 待支付订单有效期（分钟）T-61 */
  private static readonly ORDER_TTL_MINUTES = 15;

  constructor(
    @InjectRepository(BizOrder)
    private readonly orders: Repository<BizOrder>,
    @InjectRepository(BizPayment)
    private readonly payments: Repository<BizPayment>,
    @InjectRepository(BizQuizResult)
    private readonly results: Repository<BizQuizResult>,
    private readonly dataSource: DataSource,
  ) {}

  private nextOrderNo(): string {
    return `OD${Date.now()}${generateId('', 4)}`;
  }

  /** 下单：校验报告归属/风险/解锁状态，幂等建单，金额服务端锁定 */
  async createOrder(dto: CreateReportOrderDto, principal: AuthPrincipal) {
    const result = await this.results.findOne({ where: { reportId: dto.reportId } });
    if (!result) {
      throw new BusinessException(ErrorCode.REPORT_NOT_FOUND, '报告不存在', 404);
    }
    if (result.userId && result.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权购买该报告', 403);
    }
    // G-23/T-53/T-62：高风险结果全程不进入支付链路
    if (result.riskLevel === 'high') {
      throw new BusinessException(ErrorCode.FORBIDDEN, '该结果不适用付费解锁', 403);
    }
    // 已解锁：不重复建单
    if (result.unlockStatus !== 'basic') {
      return {
        orderNo: null,
        outTradeNo: null,
        amountCent: 0,
        provider: 'mock_wechat',
        status: 'already_unlocked',
        payParams: null,
        reportId: result.reportId,
      };
    }
    // 幂等键：同一按钮重复点击复用未支付订单
    const dup = await this.orders.findOne({ where: { idempotencyKey: dto.idempotencyKey } });
    if (dup) {
      if (dup.userId !== principal.sub) {
        throw new BusinessException(ErrorCode.ORDER_DUPLICATE, '幂等键冲突', 409);
      }
      return this.toPaymentView(dup);
    }

    const amountCent = QuizPayService.REPORT_PRICE_CENT;
    const order = await this.orders.save(
      this.orders.create({
        orderId: generateId(IdPrefix.order),
        orderNo: this.nextOrderNo(),
        userId: principal.sub,
        tenantId: result.tenantId || principal.tid || 'platform',
        counselorId: null,
        skuId: 'REPORT_UNLOCK',
        skuType: 'assessment',
        title: '心理测试完整报告',
        amountCent,
        discountCent: 0,
        payAmountCent: amountCent,
        status: 'pending_payment',
        idempotencyKey: dto.idempotencyKey,
        refType: 'report',
        refId: result.reportId,
        expireAt: new Date(Date.now() + QuizPayService.ORDER_TTL_MINUTES * 60_000),
      }),
    );
    const payment = await this.payments.save(
      this.payments.create({
        paymentId: generateId(IdPrefix.payment),
        orderId: order.orderId,
        orderNo: order.orderNo,
        provider: 'mock_wechat',
        outTradeNo: `${order.orderNo}${generateId('', 3)}`,
        amountCent,
        status: 'pending',
      }),
    );
    return this.toPaymentView(order, payment);
  }

  /** 支付视图：payParams 为 mock 收银台参数（真实对接时由微信 v3 签名替换） */
  private async toPaymentView(order: BizOrder, payment?: BizPayment | null) {
    const pay =
      payment ??
      (await this.payments.findOne({
        where: { orderId: order.orderId },
        order: { createdAt: 'DESC' },
      }));
    const expired = !!order.expireAt && order.expireAt.getTime() < Date.now();
    return {
      orderNo: order.orderNo,
      paymentId: pay?.paymentId ?? null,
      outTradeNo: pay?.outTradeNo ?? null,
      amountCent: order.payAmountCent,
      provider: pay?.provider ?? 'mock_wechat',
      status: expired && order.status === 'pending_payment' ? 'closed' : order.status,
      payParams:
        pay && !expired
          ? {
              appId: 'wx_mock_appid',
              timeStamp: String(Math.floor(Date.now() / 1000)),
              nonceStr: generateId('', 16),
              package: `prepay_id=mock_${pay.paymentId}`,
              signType: 'RSA',
              paySign: 'MOCK_SIGNATURE',
            }
          : null,
    };
  }

  /** 订单状态查询（T-57 前端轮询） */
  async queryOrder(no: string, principal: AuthPrincipal) {
    let payment = await this.payments.findOne({ where: { outTradeNo: no } });
    let order: BizOrder | null = null;
    if (payment) {
      order = await this.orders.findOne({ where: { orderId: payment.orderId } });
    } else {
      order = await this.orders.findOne({ where: { orderNo: no } });
      if (order) {
        payment = await this.payments.findOne({
          where: { orderId: order.orderId },
          order: { createdAt: 'DESC' },
        });
      }
    }
    if (!order || order.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.ORDER_NOT_FOUND, '订单不存在', 404);
    }
    const view = await this.toPaymentView(order, payment);
    const result = order.refId
      ? await this.results.findOne({ where: { reportId: order.refId } })
      : null;
    return {
      ...view,
      paid: order.status === 'paid' || order.status === 'fulfilled',
      unlocked: result?.unlockStatus !== 'basic' && result?.unlockStatus !== undefined,
      reportId: order.refId,
    };
  }

  /**
   * 支付结算（mock 确认与真实回调共用）：验金额、幂等、事务内解锁报告。
   * 重复支付（报告已解锁但出现新的成功流水）→ 原路退款，不重复记账。
   */
  async settle(input: {
    outTradeNo: string;
    success: boolean;
    amountCent?: number;
    transactionId?: string;
  }) {
    const payment = await this.payments.findOne({ where: { outTradeNo: input.outTradeNo } });
    if (!payment) {
      this.logger.warn(`支付回调找不到流水 outTradeNo=${input.outTradeNo}`);
      return { received: false, paid: false };
    }
    // 幂等：已结算的回调直接返回
    if (payment.status === 'success') {
      return { received: true, paid: true, idempotent: true, reportId: (await this.refOf(payment.orderId)) };
    }
    if (!input.success) {
      payment.status = 'failed';
      await this.payments.save(payment);
      return { received: true, paid: false, reportId: (await this.refOf(payment.orderId)) };
    }
    if (input.amountCent !== undefined && input.amountCent !== payment.amountCent) {
      throw new BusinessException(ErrorCode.PAYMENT_FAILED, '支付金额与订单不一致', 400);
    }
    const order = await this.orders.findOne({ where: { orderId: payment.orderId } });
    if (!order) {
      return { received: false, paid: false };
    }
    if (order.expireAt && order.expireAt.getTime() < Date.now()) {
      throw new BusinessException(ErrorCode.ORDER_STATUS_INVALID, '订单已超时，请重新下单', 410);
    }

    return this.dataSource.transaction(async (manager) => {
      const paymentRepo = manager.getRepository(BizPayment);
      const orderRepo = manager.getRepository(BizOrder);
      const resultRepo = manager.getRepository(BizQuizResult);

      const freshPay = await paymentRepo.findOne({
        where: { paymentId: payment.paymentId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!freshPay || freshPay.status === 'success') {
        return { received: true, paid: true, idempotent: true, reportId: order.refId };
      }
      const freshOrder = await orderRepo.findOne({ where: { orderId: order.orderId } });
      const result = order.refId
        ? await resultRepo.findOne({ where: { reportId: order.refId } })
        : null;

      // T-62：检测到重复支付（报告已解锁），原路退款，不重复解锁
      if (result && result.unlockStatus !== 'basic') {
        freshPay.status = 'refunded';
        await paymentRepo.save(freshPay);
        if (freshOrder) {
          freshOrder.status = 'refunded';
          await orderRepo.save(freshOrder);
        }
        this.logger.warn(`重复支付已原路退款 outTradeNo=${input.outTradeNo}`);
        return { received: true, paid: false, refunded: true, reportId: order.refId };
      }

      freshPay.status = 'success';
      freshPay.transactionId = input.transactionId ?? generateId('sim_tx_', 12);
      freshPay.paidAt = new Date();
      await paymentRepo.save(freshPay);
      if (freshOrder) {
        freshOrder.status = 'paid';
        freshOrder.paidAt = new Date();
        await orderRepo.save(freshOrder);
      }
      if (result) {
        result.unlockStatus = 'paid';
        await resultRepo.save(result);
      }
      this.logger.log(`报告买断解锁成功 reportId=${order.refId} outTradeNo=${input.outTradeNo}`);
      return { received: true, paid: true, unlocked: true, reportId: order.refId };
    });
  }

  private async refOf(orderId: string): Promise<string | null> {
    const order = await this.orders.findOne({ where: { orderId } });
    return order?.refId ?? null;
  }

  /** 异常重复扣款原路退款（T-62）：标记流水/订单退款，报告权限不回收（已解锁不回退） */
  async refund(dto: RefundReportOrderDto, principal: AuthPrincipal) {
    const payment = await this.payments.findOne({ where: { outTradeNo: dto.outTradeNo } });
    if (!payment) {
      throw new BusinessException(ErrorCode.ORDER_NOT_FOUND, '支付流水不存在', 404);
    }
    const order = await this.orders.findOne({ where: { orderId: payment.orderId } });
    if (!order || order.userId !== principal.sub) {
      throw new BusinessException(ErrorCode.FORBIDDEN, '无权操作该订单', 403);
    }
    if (payment.status !== 'success') {
      throw new BusinessException(ErrorCode.ORDER_STATUS_INVALID, '该流水不可退款', 409);
    }
    payment.status = 'refunded';
    await this.payments.save(payment);
    order.status = 'refunded';
    await this.orders.save(order);
    return { refunded: true, reason: dto.reason, reportId: order.refId };
  }
}
