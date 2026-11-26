// 由原型 v1.0 自动生成：T 编号 → 页面路由（已增强：支持 query 参数传递）
import { quizStore } from './quiz-store';
import type { QuizItem, QuizKind } from '@/api/quiz';

const ROUTE: Record<string, string> = {
  T01: '/pages/quiz/t01',
  T02: '/pages/quiz/t02',
  T03: '/pages/quiz/t03',
  T04: '/pages/quiz/t04',
  T05: '/pages/quiz/t05',
  T06: '/pages/quiz/t06',
  T07: '/pages/quiz/t07',
  T08: '/pages/quiz/t08',
  T09: '/pages/quiz/t09',
  T10: '/pages/quiz/t10',
  T11: '/pages/quiz/t11',
  T12: '/pages/quiz/t12',
  T13: '/pages/quiz/t13',
  T14: '/pages/quiz/t14',
  T15: '/pages/quiz/t15',
  T16: '/pages/quiz/t16',
  T17: '/pages/quiz/t17',
  T18: '/pages/quiz/t18',
  T19: '/pages/quiz/t19',
  T20: '/pages/quiz/t20',
  T22: '/pages/quiz/t22',
  T23: '/pages/quiz/t23',
  T24: '/pages/quiz/t24',
  T25: '/pages/quiz/t25',
  T26: '/pages/quiz/t26',
  T27: '/pages/quiz/t27',
  T28: '/pages/quiz/t28',
  T29: '/pages/quiz/t29',
  T30: '/pages/quiz/t30',
  T31: '/pages/quiz/t31',
};
const TAB = new Set(['T01', 'T02', 'T16', 'T11']);

/** 原型原始跳转：不带参数，数据从 quizStore 读 */
export function go(id: string): void {
  const url = ROUTE[id];
  if (!url) return;
  if (TAB.has(id)) {
    uni.reLaunch({ url });
    return;
  }
  uni.navigateTo({ url, fail: () => uni.reLaunch({ url }) });
}

/** 带 query 参数跳转（用于列表→详情等需要 URL 传参的场景） */
export function goWith(id: string, query: Record<string, string> = {}): void {
  const url = ROUTE[id];
  if (!url) return;
  const qs = Object.keys(query)
    .map((k) => `${k}=${encodeURIComponent(query[k])}`)
    .join('&');
  const full = qs ? `${url}?${qs}` : url;
  if (TAB.has(id)) {
    uni.reLaunch({ url: full });
    return;
  }
  uni.navigateTo({ url: full, fail: () => uni.reLaunch({ url: full }) });
}

/** 从列表/首页进入某个测评：写入 store 后跳详情页 */
export function openQuiz(item: QuizItem, detailId = 'T03'): void {
  quizStore.setCurrent(item);
  goWith(detailId, { quizId: item.quizId });
}

/** 从量表引导页进入答题：量表走 T30 引导 → T31 答题 */
export function openScale(scaleId: string, item?: QuizItem): void {
  quizStore.state.scaleId = scaleId;
  if (item) quizStore.setCurrent(item);
  else quizStore.setCurrentById(scaleId, 'scale');
  go('T30');
}

/** 开始答题：按题型跳对应答题页 */
export function startPlay(kind?: QuizKind): void {
  go(quizStore.playTarget(kind));
}

export default { go, goWith, openQuiz, openScale, startPlay };
