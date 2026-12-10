/**
 * 流量主广告统一封装（v0.9）
 *
 * 合规前提（缺一不可，否则全部不展示）：
 * 1. 小程序累计独立访客 UV ≥ 500 且已在公众平台开通流量主；
 * 2. 后端 GET /q/runtime 下发 adsEnabled=true 且对应广告位 ID 非空；
 * 3. 当前用户未处于危机状态（G-23）——危机用户不展示任何广告。
 *
 * 设计原则：
 * - 广告位 ID 全部由后端下发，代码里不硬编码；
 * - 任何广告加载/展示失败都静默降级，绝不影响主流程；
 * - 插屏广告默认关闭（INTERSTITIAL_ENABLED=false），心理场景打扰最大；
 * - 激励视频用于"用户主动看广告换权益"，不诱导、不强制。
 *
 * 平台兼容：用运行时 typeof wx 判断替代条件编译（H5 下开关默认关，不会走到 wx 调用）。
 */
import { runtime } from './compliance';

/** 插屏广告开关（2026-12-09 应用户要求打开；仍受 adsEnabled / 广告位 ID / 危机会话三重保护） */
const INTERSTITIAL_ENABLED = true;

/** 单用户展示频次：激励视频两次展示最小间隔（毫秒），避免打扰 */
const REWARDED_MIN_INTERVAL_MS = 60_000;
let lastRewardedAt = 0;

type AdType = 'rewarded' | 'banner' | 'interstitial';

interface AdConfig {
  enabled: boolean;
  unitId: string;
}

/** 是否小程序环境（wx 对象存在） */
function isMp(): boolean {
  return typeof wx !== 'undefined';
}

function configOf(type: AdType): AdConfig {
  const r = runtime.value;
  if (!r.adsEnabled) return { enabled: false, unitId: '' };
  switch (type) {
    case 'rewarded':
      return { enabled: !!r.adRewardedId, unitId: r.adRewardedId };
    case 'banner':
      return { enabled: !!r.adBannerId, unitId: r.adBannerId };
    case 'interstitial':
      return {
        enabled: INTERSTITIAL_ENABLED && !!r.adInterstitialId,
        unitId: r.adInterstitialId,
      };
    default:
      return { enabled: false, unitId: '' };
  }
}

/** 会话级危机标记：用户本次使用中被 G-23 中断后，整个会话不再展示任何广告 */
let sessionCrisis = false;
/** 标记当前会话进入危机状态（由风险中断链路调用） */
export function markSessionCrisis(): void {
  sessionCrisis = true;
}
function inCrisis(): boolean {
  return sessionCrisis;
}

/** 整开关：广告是否可用于当前场景 */
export function adsReady(type: AdType): boolean {
  const cfg = configOf(type);
  return isMp() && cfg.enabled && !inCrisis();
}

/**
 * 激励视频：用户主动观看换取权益。
 * 返回 Promise<boolean>：true=完整看完（可发奖励），false=未看完/失败/不可用。
 * 调用方务必只在 true 时发放权益；失败时静默降级，不阻塞用户。
 */
export function showRewardedAd(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!adsReady('rewarded')) {
      resolve(false);
      return;
    }
    const now = Date.now();
    if (now - lastRewardedAt < REWARDED_MIN_INTERVAL_MS) {
      resolve(false);
      return;
    }
    const cfg = configOf('rewarded');
    let ad: any;
    try {
      ad = wx.createRewardedVideoAd({ adUnitId: cfg.unitId });
      if (!ad) {
        resolve(false);
        return;
      }
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (ok) lastRewardedAt = Date.now();
        ad.offClose?.();
        ad.offError?.();
        resolve(ok);
      };
      ad.onClose((res: { isEnded?: boolean }) => done(res?.isEnded === true));
      ad.onError(() => done(false));
      ad.load()
        .then(() => ad.show())
        .catch(() => {
          // 加载失败时再 show 一次（微信广告实例有时 load 失败但 show 可用）
          ad.show().catch(() => done(false));
        });
    } catch {
      resolve(false);
    }
  });
}

/**
 * Banner 广告：页面底部常驻条。
 * 返回 destroy 函数；页面 onUnmounted 时必须调用，否则内存泄漏/重叠。
 */
export function showBannerAd(anchor?: 'top' | 'bottom'): () => void {
  if (!adsReady('banner')) return () => {};
  let destroyed = false;
  let ad: any;
  try {
    const cfg = configOf('banner');
    const sys = typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync();
    const windowWidth = sys.windowWidth ?? 375;
    ad = wx.createBannerAd({
      adUnitId: cfg.unitId,
      style: {
        left: 0,
        top: anchor === 'top' ? 0 : (sys.windowHeight ?? 667) - 100,
        width: windowWidth,
      },
    });
    ad.onError(() => {
      // 静默降级：不打断页面
    });
    ad.show().catch(() => {});
  } catch {
    return () => {};
  }
  return () => {
    if (destroyed) return;
    destroyed = true;
    try {
      ad?.destroy();
    } catch {
      // ignore
    }
  };
}

/**
 * 插屏广告：默认关闭（INTERSTITIAL_ENABLED=false）。
 * 若未来经评估开启，也只在页面切换的明确节点调用，不在情绪日记/危机场景弹出。
 */
export function showInterstitialAd(): void {
  if (!adsReady('interstitial')) return;
  let ad: any;
  try {
    const cfg = configOf('interstitial');
    ad = wx.createInterstitialAd({ adUnitId: cfg.unitId });
    ad.onError(() => {});
    ad.show().catch(() => {});
  } catch {
    // 静默降级
  }
}

/** 封面广告（splash）：由流量主后台直接配置，零代码，本模块不创建实例 */

export default {
  adsReady,
  showRewardedAd,
  showBannerAd,
  showInterstitialAd,
  markSessionCrisis,
};
