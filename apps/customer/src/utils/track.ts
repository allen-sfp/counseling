import { growthApi } from '../api/business';

/**
 * 埋点（C4 等）：失败静默，不阻塞页面。
 * eventName 例如 search_used / card_click / card_shuffle / scale_center_view。
 *
 * v0.7.19：体验版走微信内网通道，埋点若与首屏数据同时发出会抢占通道、
 * 拖慢用户可见的数据加载。改为「延迟 1.5s + 串行队列」：
 *   · 延迟让首屏数据先返回
 *   · 串行避免多条埋点并发挤占 callContainer
 *   · 队列上限 20，防止长时间停留时无限堆积
 */
interface TrackPayload {
  eventName: string;
  payload: Record<string, unknown>;
  page: string;
}

const QUEUE: TrackPayload[] = [];
const MAX_QUEUE = 20;
const FLUSH_DELAY_MS = 1_500;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;

function flush(): void {
  if (flushing) return;
  flushing = true;
  const batch = QUEUE.splice(0);
  void (async () => {
    for (const item of batch) {
      try {
        await growthApi.track(item);
      } catch {
        // 埋点失败静默
      }
    }
    flushing = false;
    // flush 期间新进队的事件，重新排一个延迟
    if (QUEUE.length > 0 && !flushTimer) {
      flushTimer = setTimeout(flush, FLUSH_DELAY_MS);
    }
  })();
}

function scheduleFlush(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flush();
  }, FLUSH_DELAY_MS);
}

export function track(
  eventName: string,
  payload: Record<string, unknown> = {},
  page = '',
): void {
  QUEUE.push({ eventName, page, payload });
  if (QUEUE.length >= MAX_QUEUE) {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    flush();
    return;
  }
  scheduleFlush();
}
