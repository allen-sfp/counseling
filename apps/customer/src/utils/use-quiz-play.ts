/**
 * 答题流程共享逻辑（T04 文字 / T05 图片 / T31 量表 三页复用）。
 * 负责：会话创建或恢复、逐题作答、实时风险中断、提交计分。
 * 服务端权威计分，前端只下发选项、渲染题目与结果。
 *
 * v0.6.4 交互：选中答案后自动提交并进入下一题，最后一题自动交卷；
 * 底部只保留「上一题」，回退后恢复该题已选答案，再点选项（含原选项）即继续前进。
 */
import { computed, ref, onMounted, onUnmounted } from 'vue';
import { quizApi, type PublicQuestion } from '@/api/quiz';
import { quizStore } from './quiz-store';
import { ensureQuizLogin } from './quiz-auth';

/** 选中后停留多久再前进（ms）：留出选中态的视觉反馈时间 */
const AUTO_ADVANCE_MS = 350;

export function useQuizPlay() {
  const loading = ref(true);
  const submitting = ref(false);
  const advancing = ref(false);
  const questions = ref<PublicQuestion[]>([]);
  const currentNo = ref(1);
  const selected = ref<string | null>(null);
  /** 本地答案快照：用于「上一题」回退时恢复已选答案 */
  const answers = ref<Record<number, string>>({});
  const total = ref(0);
  const name = ref('');
  const kind = ref<string>('fun_text');
  const error = ref('');

  let advanceTimer: ReturnType<typeof setTimeout> | null = null;

  const current = computed<PublicQuestion | null>(
    () => questions.value.find((q) => q.no === currentNo.value) ?? null,
  );
  const progress = computed(() =>
    total.value ? Math.round((currentNo.value / total.value) * 100) : 0,
  );

  function cancelAdvance(): void {
    if (advanceTimer) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
  }

  async function init(): Promise<void> {
    loading.value = true;
    error.value = '';
    try {
      await ensureQuizLogin();
      const store = quizStore.state;
      const quizId = store.current?.quizId ?? store.session?.quizId;
      if (!quizId) {
        error.value = '未选择测评，请从首页重新进入';
        loading.value = false;
        return;
      }

      if (store.session?.sessionId) {
        // 断点续答：恢复已有会话
        const resumed = await quizApi.resume(store.session.sessionId);
        quizStore.setSession(resumed);
        questions.value = resumed.questions ?? [];
        total.value = questions.value.length;
        name.value = store.current?.name ?? resumed.quizId;
        kind.value = resumed.kind;
        const restored: Record<number, string> = {};
        Object.entries(resumed.answers ?? {}).forEach(([key, value]) => {
          const no = Number(key);
          if (no > 0 && value?.option) restored[no] = value.option;
        });
        answers.value = restored;
        currentNo.value = resumed.currentNo && resumed.currentNo > 0 ? resumed.currentNo : 1;
        selected.value = restored[currentNo.value] ?? null;
      } else {
        // 新建会话
        const started = await quizApi.start(quizId);
        quizStore.setSession(started);
        questions.value = started.questions ?? [];
        total.value = started.total ?? questions.value.length;
        name.value = started.name;
        kind.value = started.kind;
        currentNo.value = 1;
        selected.value = null;
        answers.value = {};
      }
    } catch (e) {
      error.value = (e as Error)?.message ?? '加载题目失败';
    } finally {
      loading.value = false;
    }
  }

  /**
   * 选中答案：先展示选中态，稍后自动提交并前进。
   * 连续点选会取消上一次 pending，只提交最终选择；提交期间锁定避免重复提交。
   */
  function pick(option: string): void {
    if (advancing.value || submitting.value) return;
    selected.value = option;
    cancelAdvance();
    advanceTimer = setTimeout(() => {
      advanceTimer = null;
      void advance();
    }, AUTO_ADVANCE_MS);
  }

  /** 自动前进：最后一题直接交卷，其余提交当前题后进入下一题 */
  async function advance(): Promise<void> {
    if (advancing.value || submitting.value || !selected.value) return;
    advancing.value = true;
    try {
      if (currentNo.value >= total.value) {
        await submit();
      } else {
        await answerCurrent();
      }
    } finally {
      advancing.value = false;
    }
  }

  /** 上一题：回退并恢复该题已选答案；重新点选后自动前进 */
  function prev(): void {
    if (advancing.value || submitting.value) return;
    cancelAdvance();
    if (currentNo.value <= 1) return;
    currentNo.value = currentNo.value - 1;
    selected.value = answers.value[currentNo.value] ?? null;
  }

  /** 提交单题答案，返回是否触发中断 */
  async function answerCurrent(): Promise<boolean> {
    const sessionId = quizStore.state.session?.sessionId;
    if (!sessionId || !selected.value) return false;
    const no = currentNo.value;
    const option = selected.value;
    try {
      const result = await quizApi.answer(sessionId, no, option);
      if (result.interrupt) {
        quizStore.markInterrupted();
        uni.navigateTo({ url: '/pages/quiz/t15' });
        return true;
      }
      // 后端 answer() 允许按题号覆盖答案（session.currentNo 用 Math.max 不回退），
      // 因此「上一题」改答案后重新提交是安全的。
      answers.value[no] = option;
      // 不能用 result.finished 判断是否结束：回退重答时所有题都已答过，
      // finished 恒为 true，会停在原题表现为「下一题没反应」。以本地题号为准。
      if (no >= total.value) {
        return false; // 最后一题由 submit() 统一提交
      }
      // 后端 answer 返回的 currentNo 是「刚答完的题号」（答第1题返回1），
      // 不能拿它当下一题号；按本地进度 +1 前进，并恢复该题已选答案（若曾回退过）。
      currentNo.value = no + 1;
      selected.value = answers.value[currentNo.value] ?? null;
      return false;
    } catch {
      // 请求层已提示；保留当前题与选中态，用户可再次点选重试
      return false;
    }
  }

  /** 提交整份测评计分，写入 store 后跳结果页 */
  async function submit(): Promise<void> {
    const sessionId = quizStore.state.session?.sessionId;
    if (!sessionId || submitting.value) return;
    submitting.value = true;
    try {
      // 若最后一题尚未作答，先补交
      if (selected.value && currentNo.value <= total.value) {
        const last = await quizApi.answer(sessionId, currentNo.value, selected.value);
        if (last.interrupt) {
          quizStore.markInterrupted();
          uni.navigateTo({ url: '/pages/quiz/t15' });
          return;
        }
        answers.value[currentNo.value] = selected.value;
      }
      const score = await quizApi.submit(sessionId);
      quizStore.setSubmitted(score);
      if (score.interrupt || score.riskLevel === 'high') {
        uni.navigateTo({ url: '/pages/quiz/t15' });
        return;
      }
      // v0.7.13：统一进新结果页 result.vue（类型匹配度 + 解读 + 海报分享）。
      // 原跳 T06/T07 旧结果页（「你的得分 8/12」「用免费额度解锁」）已不再作为答题终点。
      const qid = quizStore.state.current?.quizId ?? quizStore.state.session?.quizId ?? '';
      uni.redirectTo({
        url: `/pages/quiz/result?reportId=${score.reportId || ''}&quizId=${encodeURIComponent(qid)}&name=${encodeURIComponent(name.value)}&kind=${kind.value}`,
      });
    } catch {
      // 请求层已提示；保留页面，用户可再次点选最后一题重试
    } finally {
      submitting.value = false;
    }
  }

  /** 选项字母：0→A,1→B...（仅作展示序号） */
  function label(i: number): string {
    return String.fromCharCode(65 + i);
  }

  /**
   * 提交给后端的选项值：必须用 value ?? label。
   * 后端 answer() 以 (o.value ?? o.label) 匹配；量表题只有 label 无 value，
   * 若误传 A/B/C/D 会校验失败。
   */
  function optionValue(op: { label?: string; value?: string }, i: number): string {
    return op.value ?? op.label ?? label(i);
  }

  onMounted(init);
  onUnmounted(cancelAdvance);

  return {
    loading,
    submitting,
    advancing,
    questions,
    current,
    currentNo,
    total,
    name,
    kind,
    selected,
    answers,
    progress,
    error,
    init,
    pick,
    prev,
    answerCurrent,
    submit,
    label,
    optionValue,
  };
}
