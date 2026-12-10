/**
 * 主体合规模式（v0.7.6）
 *
 * 后端 GET /q/runtime 下发当前主体模式与能力开关，前端所有「预约/付费/入驻」入口统一读这里。
 * 默认值取安全侧（全关），即使接口未返回也不会误暴露违规入口。
 *
 * 个人主体（personal）：咨询师列表/详情保留展示，但预约、价格、付费、入驻入口全部隐藏。
 * 企业/个体户（business）：全部功能恢复。
 * 个体工商户下来后只需改 server/.env.local 的 COMPLIANCE_MODE=business 并重启后端，前端无需改动。
 */
import { ref, computed } from 'vue';
import { request } from '@/api/http';

export interface RuntimeFeatures {
  mode: 'personal' | 'business';
  /** 咨询师预约动作（列表/详情展示始终保留） */
  booking: boolean;
  /** 一切价格/付费展示 */
  payment: boolean;
  /** 咨询师入驻申请入口 */
  onboarding: boolean;
  /** 咨询师详情页对接二维码（总开关；具体咨询师仍需已书面授权且配置了二维码） */
  contactQr: boolean;
  /** v0.9 流量主广告总开关（默认关，UV≥500 且开通流量主后才开） */
  adsEnabled: boolean;
  /** 各广告位 ID；为空表示未配置，前端不得创建实例 */
  adRewardedId: string;
  adBannerId: string;
  adInterstitialId: string;
  /** v0.9 虚拟支付开关：仅 business 主体且开通虚拟支付商户号才可能为 true */
  virtualPayEnabled: boolean;
}

/** 安全默认值：接口拉取前按个人主体处理，避免短暂暴露付费入口 */
const SAFE_DEFAULT: RuntimeFeatures = {
  mode: 'personal',
  booking: false,
  payment: false,
  onboarding: false,
  contactQr: false,
  adsEnabled: false,
  adRewardedId: '',
  adBannerId: '',
  adInterstitialId: '',
  virtualPayEnabled: false,
};

export const runtime = ref<RuntimeFeatures>({ ...SAFE_DEFAULT });

/** 是否企业/个体户完整版 */
export const isBusiness = computed(() => runtime.value.mode === 'business');
/** 是否可展示咨询师预约入口 */
export const canBook = computed(() => runtime.value.booking);
/** 是否可展示价格/付费 */
export const canPay = computed(() => runtime.value.payment);
/** 是否可展示入驻入口 */
export const canOnboard = computed(() => runtime.value.onboarding);
/** 是否可展示咨询师对接二维码（总开关；具体咨询师仍需后端下发 contactQrUrl） */
export const canContactQr = computed(() => runtime.value.contactQr);
/** v0.9 是否可展示广告（总开关；各形式还需对应广告位 ID 非空） */
export const canShowAds = computed(() => runtime.value.adsEnabled);
/** v0.9 是否可走虚拟支付（仅企业/个体户，默认关） */
export const canVirtualPay = computed(() => runtime.value.virtualPayEnabled);

let loaded = false;

/** 拉取能力开关；失败保持安全默认，不阻断启动 */
export async function loadCompliance(): Promise<void> {
  if (loaded) return;
  try {
    const data = await request<RuntimeFeatures>({ url: '/q/runtime' });
    if (data && (data.mode === 'personal' || data.mode === 'business')) {
      runtime.value = data;
      loaded = true;
    }
  } catch (e) {
    // 个人主体上线时网络异常也按安全默认处理，不打印堆栈避免噪音
    console.warn('[compliance] runtime load failed, keeping safe defaults', e);
  }
}

export default {
  runtime,
  isBusiness,
  canBook,
  canPay,
  canOnboard,
  canContactQr,
  canShowAds,
  canVirtualPay,
  loadCompliance,
};
