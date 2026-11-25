/**
 * 报告买断支付 API（T-55～T-62）。
 * 当前 provider=mock_wechat：下单返回模拟收银台参数；
 * 小程序端 requestPayment 与「模拟支付」按钮都只负责拉起/确认，最终解锁以服务端 settle 为准。
 * 后续真实微信支付只需服务端替换验签，前端调用路径不变。
 */
import { request } from './http';
import { loadTokens } from './http';

export interface PayParams {
  appId: string;
  timeStamp: string;
  nonceStr: string;
  package: string;
  signType: string;
  paySign: string;
}

export interface CreateOrderResult {
  orderNo: string | null;
  outTradeNo: string | null;
  amountCent: number;
  provider: string;
  status: string;
  payParams: PayParams | null;
  reportId?: string;
}

export interface OrderQueryResult {
  orderNo: string;
  outTradeNo: string;
  amountCent: number;
  provider: string;
  status: string;
  paid: boolean;
  unlocked: boolean;
  reportId: string | null;
  payParams: PayParams | null;
}

export interface SettleResult {
  received: boolean;
  paid: boolean;
  unlocked?: boolean;
  idempotent?: boolean;
  refunded?: boolean;
  reportId?: string | null;
}

/** 前端生成幂等键（无 crypto.randomUUID 时降级） */
export function genIdempotencyKey(): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `idem_${rand}`;
}

export const payApi = {
  /** T-55 创建报告买断订单（金额服务端锁定 990 分） */
  createOrder: (reportId: string, idempotencyKey: string) =>
    request<CreateOrderResult>({
      url: '/g/payments/order',
      method: 'POST',
      data: { reportId, idempotencyKey },
    }),

  /** T-57 查询订单状态（前端轮询） */
  queryOrder: (no: string) =>
    request<OrderQueryResult>({ url: `/g/payments/order/${no}` }),

  /**
   * 拉起微信支付；mock 阶段 payParams 为模拟签名，真机会失败。
   * 返回是否成功拉起（success 仅代表拉起成功，最终以服务端回调为准）。
   */
  requestWxPayment: (payParams: PayParams): Promise<boolean> =>
    new Promise((resolve) => {
      // #ifdef MP-WEIXIN
      uni.requestPayment({
        provider: 'wxpay',
        timeStamp: payParams.timeStamp,
        nonceStr: payParams.nonceStr,
        package: payParams.package,
        signType: payParams.signType as 'RSA',
        paySign: payParams.paySign,
        success: () => resolve(true),
        fail: () => resolve(false),
      });
      // #endif
      // #ifndef MP-WEIXIN
      // H5/开发态无微信收银台，直接视为未拉起，由「模拟支付」按钮驱动 mock 流程
      void payParams;
      resolve(false);
      // #endif
    }),

  /**
   * mock 确认支付（仅用于 provider=mock_wechat）。
   * 真实对接后此接口保留但不再由前端调用，改由微信服务端回调 /g/payments/notify。
   */
  mockConfirm: (outTradeNo: string, success: boolean) =>
    request<SettleResult>({
      url: '/g/payments/mock/confirm',
      method: 'POST',
      data: { outTradeNo, success },
    }),

  /** T-62 异常重复扣款原路退款（通常服务端自动触发，前端仅展示结果） */
  refund: (outTradeNo: string, reason: string) =>
    request<{ refunded: boolean; reportId: string | null }>({
      url: '/g/payments/refund',
      method: 'POST',
      data: { outTradeNo, reason },
    }),
};

/** 是否已登录（决定答题/解锁链路是否需要先登录） */
export function hasLogin(): boolean {
  return !!loadTokens();
}
