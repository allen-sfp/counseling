import { imApi, notificationApi } from '../api/business';
import { loadTokens } from '../api/http';

/** 消息 tab 在 tabBar 中的下标（首页 / 学习中心 / 消息 / 我的） */
export const MESSAGE_TAB_INDEX = 2;

/**
 * 消息角标（C6-01）：IM 未读 + 系统通知未读，汇总展示在「消息」tab。
 * 未登录或网络异常时静默清除，不打断页面。
 */
export async function refreshMessageBadge(): Promise<void> {
  if (!loadTokens()) {
    uni.removeTabBarBadge({ index: MESSAGE_TAB_INDEX, fail: () => undefined });
    return;
  }
  try {
    const [im, notice] = await Promise.all([imApi.unread(), notificationApi.unread()]);
    const total = (im?.count ?? 0) + (notice?.count ?? 0);
    if (total > 0) {
      uni.setTabBarBadge({
        index: MESSAGE_TAB_INDEX,
        text: total > 99 ? '99+' : String(total),
        fail: () => undefined,
      });
    } else {
      uni.removeTabBarBadge({ index: MESSAGE_TAB_INDEX, fail: () => undefined });
    }
  } catch {
    // 未登录 / 网络异常：忽略角标刷新
  }
}
