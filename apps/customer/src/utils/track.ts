import { growthApi } from '../api/business';

/**
 * 埋点（C4 等）：失败静默，不阻塞页面。
 * eventName 例如 search_used / card_click / card_shuffle / scale_center_view。
 */
export function track(
  eventName: string,
  payload: Record<string, unknown> = {},
  page = '',
): void {
  void growthApi.track({ eventName, page, payload }).catch(() => undefined);
}
