import { ref } from 'vue';
import { imApi, notificationApi } from '../api/business';
import { loadTokens } from '../api/http';

/** 「我的」Tab 在底栏中的下标（首页 / 分类 / AI倾听 / 我的）；通知红点迁移到这里 */
export const MESSAGE_TAB_INDEX = 3;

/**
 * v0.7 四个 tab 由自定义 TabBar 组件用 uni.reLaunch 切换，不是原生 tabBar，
 * uni.setTabBarBadge 在这些页面上不生效。这个全局状态供 TabBar.vue 在「我的」上渲染红点。
 */
export const messageUnread = ref(0);

/**
 * 消息角标（C6-01）：IM 未读 + 系统通知未读，汇总展示在「我的」tab。
 * 未登录或网络异常时静默清除，不打断页面。
 */
export async function refreshMessageBadge(): Promise<void> {
  if (!loadTokens()) {
    messageUnread.value = 0;
    uni.removeTabBarBadge({ index: MESSAGE_TAB_INDEX, fail: () => undefined });
    return;
  }
  try {
    const [im, notice] = await Promise.all([imApi.unread(), notificationApi.unread()]);
    const total = (im?.count ?? 0) + (notice?.count ?? 0);
    messageUnread.value = total;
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
    // 未登录 / 网络异常：忽略角标刷新，同时清掉自定义 TabBar 红点
    messageUnread.value = 0;
  }
}
