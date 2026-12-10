/**
 * 虚拟支付 API（v0.9 预留）。
 *
 * ⚠️ 与 pay.ts 的普通支付（wx.requestPayment）完全不同，不可混用：
 * - 虚拟商品（报告深度解读解锁）必须走 wx.requestVirtualPayment；
 * - Android/鸿蒙/Windows 由平台路由到微信支付，iOS 路由到 Apple 支付；
 * - 仅企业/个体户主体 + 已开通虚拟支付商户号可用；个人主体全链路关闭。
 *
 * 当前阶段：后端 virtualPayEnabled=false，所有入口隐藏；本文件仅做预留封装，
 * 未接真实商户号前 requestVirtualPay 直接返回 false，不会拉起任何支付。
 */
import { request } from './http';
import { runtime } from '@/utils/compliance';

export interface VirtualPayOrder {
  orderNo: string | null;
  outTradeNo: string | null;
  amountCent: number;
  provider: 'virtual_wechat';
  status: string;
  /** 真实接入后为 wx.requestVirtualPayment 所需参数；预留阶段为 null */
  payParams: Record<string, unknown> | null;
  reportId: string | null;
  /** true=预留订单（未接商户号），前端不得拉起真实支付 */
  reserved?: boolean;
}

export interface VirtualPayQuery {
  orderNo: string;
  outTradeNo: string;
  amountCent: number;
  provider: string;
  status: string;
  paid: boolean;
  unlocked: boolean;
  reportId: string | null;
  payParams: Record<string, unknown> | null;
}

export const virtualPayApi = {
  /** 是否可用（个人主体/未开通一律 false） */
  available: (): boolean => runtime.value.virtualPayEnabled === true,

  /** 创建报告深度解读解锁订单（幂等） */
  createOrder: (reportId: string, idempotencyKey: string) =>
    request<VirtualPayOrder>({
      url: '/g/virtual-pay/order',
      method: 'POST',
      data: { reportId, idempotencyKey },
    }),

  /** 查询订单（前端轮询兜底，防止 success 回调丢失） */
  queryOrder: (no: string) =>
    request<VirtualPayQuery>({ url: `/g/virtual-pay/order/${no}` }),

  /**
   * 拉起虚拟支付（预留）。
   * 真实接入时：后端下单返回 payParams（含 payToken/sign 等），此处透传给 wx.requestVirtualPayment。
   * 当前未接商户号，reserved=true 或 payParams=null 时直接返回 false，不拉起任何支付。
   */
  requestVirtualPay: (order: VirtualPayOrder): Promise<boolean> =>
    new Promise((resolve) => {
      // 运行时判断小程序环境；H5 下 wx 不存在直接降级
      if (typeof wx === 'undefined') {
        resolve(false);
        return;
      }
      if (!virtualPayApi.available() || order.reserved || !order.payParams) {
        // 预留阶段：未接商户号，绝不拉起真实支付
        resolve(false);
        return;
      }
      try {
        (wx as any).requestVirtualPayment({
          ...order.payParams,
          success: () => resolve(true),
          fail: () => resolve(false),
        });
      } catch {
        resolve(false);
      }
    }),
};

export default virtualPayApi;
