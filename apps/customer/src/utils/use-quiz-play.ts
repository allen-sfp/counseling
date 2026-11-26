/**
 * 答题流程共享逻辑（T04 文字 / T05 图片 / T31 量表 三页复用）。
 * 负责：会话创建或恢复、逐题作答、实时风险中断、提交计分。
 * 服务端权威计分，前端只下发选项、渲染题目与结果。
 */
import { computed, ref, onMounted } from 'vue';
import { quizApi, type PublicQuestion } from '@/api/quiz';
import { quizStore } from './quiz-store';
import { ensureQuizLogin } from './quiz-auth';

export function useQuizPlay() {
  const loading = ref(true);
  const submitting = ref(false);
  const questions = ref<PublicQuestion[]>([]);
  const currentNo = ref(1);
  const selected = ref<string | null>(null);
  const total = ref(0);
  const name = ref('');
  const kind = ref<string>('fun_text');
  const error = ref('');

  const current = computed<PublicQuestion | null>(
    () => questions.value.find((q) => q.no === currentNo.value) ?? null,
  );
  const progress = computed(() =>
    total.value ? Math.round((currentNo.value / total.value) * 100) : 0,
  );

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
        currentNo.value = resumed.currentNo && resumed.currentNo > 0 ? resumed.currentNo : 1;
        const answered = resumed.answers?.[String(currentNo.value)];
        selected.value = answered?.option ?? null;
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
      }
    } catch (e) {
      error.value = (e as Error)?.message ?? '加载题目失败';
    } finally {
      loading.value = false;
    }
  }

  function pick(option: string): void {
    selected.value = option;
  }

  /** 提交单题答案，返回是否触发中断 */
  async function answerCurrent(): Promise<boolean> {
    const sessionId = quizStore.state.session?.sessionId;
    if (!sessionId || !selected.value) return false;
    try {
      const result = await quizApi.answer(sessionId, currentNo.value, selected.value);
      if (result.interrupt) {
        quizStore.markInterrupted();
        uni.navigateTo({ url: '/pages/quiz/t15' });
        return true;
      }
      if (result.finished || currentNo.value >= total.value) {
        return false; // 由 submit() 统一提交
      }
      currentNo.value = result.currentNo ?? currentNo.value + 1;
      selected.value = null;
      return false;
    } catch (e) {
      error.value = (e as Error)?.message ?? '作答失败';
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
      }
      const score = await quizApi.submit(sessionId);
      quizStore.setSubmitted(score);
      if (score.interrupt || score.riskLevel === 'high') {
        uni.navigateTo({ url: '/pages/quiz/t15' });
        return;
      }
      const resultPage = kind.value === 'scale' || score.riskLevel !== null ? 'T07' : 'T06';
      uni.navigateTo({ url: resultPage === 'T07' ? '/pages/quiz/t07' : '/pages/quiz/t06' });
    } catch (e) {
      error.value = (e as Error)?.message ?? '提交失败';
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

  return {
    loading,
    submitting,
    questions,
    current,
    currentNo,
    total,
    name,
    kind,
    selected,
    progress,
    error,
    init,
    pick,
    answerCurrent,
    submit,
    label,
    optionValue,
  };
}
