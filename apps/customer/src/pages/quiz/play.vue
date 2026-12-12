<template>
  <view class="quiz-page play">
    <!-- v1.3：原生导航栏已显示返回箭头+测评名，自绘头部精简为一行元信息，避免双层挤压换行 -->
    <view class="q-meta">
      <text class="q-meta-count">第 {{ answeredCount + 1 }} 题 / 共 {{ questions.length }} 题</text>
      <text class="q-hd-home" @click="goHome">首页</text>
    </view>

    <!-- 进度条 -->
    <view class="progress">
      <view class="progress-bar" :style="{ width: progressPercent + '%' }" />
    </view>

    <view v-if="loading" class="q-card q-center q-muted">题目加载中…</view>

    <template v-else>
      <view class="q-card question-card">
        <text class="q-pill" v-if="current?.type === 'image'">图片脑力测</text>
        <text class="q-pill" v-else-if="current?.type === 'likert'">状态自评</text>

        <view class="q-title" v-if="current?.text">{{ current.no }}. {{ current.text }}</view>

        <!-- 图片题：题面图 + 4 选项图 -->
        <block v-if="current?.type === 'image'">
          <image v-if="current.stemImage" class="stem-image" :src="imgUrl(current.stemImage)" mode="widthFix" />
          <view class="option-grid">
            <view
              v-for="(opt, i) in imageOptions"
              :key="i"
              class="image-option"
              :class="{ selected: selected === opt.value }"
              @click="choose(opt.value)"
            >
              <image v-if="opt.image" :src="imgUrl(opt.image)" mode="aspectFit" class="option-img" />
              <text class="option-label">{{ opt.value }}</text>
            </view>
          </view>
        </block>

        <!-- 文字题 / 李克特题 -->
        <view v-else class="option-list">
          <view
            v-for="opt in textOptions"
            :key="opt.value"
            class="option-item"
            :class="{ selected: selected === opt.value }"
            @click="choose(opt.value)"
          >
            <view class="opt-dot">{{ opt.letter }}</view>
            <text class="opt-label">{{ opt.label }}</text>
          </view>
        </view>
      </view>

      <text class="q-tiny hint">请根据真实感受作答 · 选中后自动进入下一题</text>
    </template>

    <view class="bottom-bar">
      <button v-if="currentNo > 1" class="q-btn-ghost" :disabled="advancing || submitting" @click="prev">‹ 上一题</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onLoad, onUnload } from '@dcloudio/uni-app';
import { quizApi, type PublicQuestion } from '../../api/quiz';
import { goHome } from '../../utils/quiz-nav';
import { quizStore } from '../../utils/quiz-store';
import { quizImgSrc } from '../../utils/quiz-image';
import { safeDecodeParam } from '../../utils/param-decode';
import { markSessionCrisis } from '../../utils/ads';

const quizId = ref('');
const quizName = ref('测评中');
const kind = ref('');
const sessionId = ref('');
const questions = ref<PublicQuestion[]>([]);
const currentNo = ref(1);
const selected = ref('');
const loading = ref(true);
const submitting = ref(false);
const advancing = ref(false);
/** 本地答案快照：支持「上一题」回退时恢复已选答案 */
const answers = ref<Record<number, string>>({});
const startAt = Date.now();
const AUTO_ADVANCE_MS = 350;
let advanceTimer: ReturnType<typeof setTimeout> | null = null;

function cancelAdvance(): void {
  if (advanceTimer) {
    clearTimeout(advanceTimer);
    advanceTimer = null;
  }
}

const current = computed(() => questions.value.find((q) => q.no === currentNo.value));
const isLast = computed(() => currentNo.value >= questions.value.length);
const answeredCount = computed(() => questions.value.filter((q) => q.no < currentNo.value).length);
const progressPercent = computed(() =>
  questions.value.length ? Math.round((answeredCount.value / questions.value.length) * 100) : 0,
);
/**
 * v1.3：展示序号（A/B/C/D）与提交值分离。
 * 趣味题 value 是英文标识（pioneer / earth_anchor 等长串），旧版直接拿它当圆标，
 * 撑破 48rpx 圆并与中文文案重叠。提交仍用真实 value（后端按它匹配，见 use-quiz-play.optionValue）。
 */
function optionLetter(i: number): string {
  return String.fromCharCode(65 + i);
}
const textOptions = computed(() =>
  (current.value?.options || []).map((o, i) => ({
    letter: optionLetter(i),
    // 提交值：优先 value，量表题无 value 时用 label，都不存在才回退字母
    value: o.value ?? o.label ?? optionLetter(i),
    label: o.label ?? o.value ?? '',
  })),
);
const imageOptions = computed(() => {
  const opts = current.value?.options || [];
  const imgs = current.value?.optionImages || [];
  return (opts.length ? opts : [{ value: 'A' }, { value: 'B' }, { value: 'C' }, { value: 'D' }]).map(
    (o, i) => ({ value: o.value ?? String.fromCharCode(65 + i), image: imgs[i] }),
  );
});

/** v0.7.18：体验版走内网 base64，异步解析后回填，模板 src 随响应式自动更新 */
const imgSrcCache = reactive<Record<string, string>>({});
const pendingImgs = new Set<string>();

function imgUrl(path?: string): string {
  if (!path) return '';
  const hit = imgSrcCache[path];
  if (hit) return hit;
  if (!pendingImgs.has(path)) {
    pendingImgs.add(path);
    void quizImgSrc(path)
      .then((src) => { imgSrcCache[path] = src; })
      .catch(() => { pendingImgs.delete(path); });
  }
  return '';
}

function choose(value: string): void {
  if (advancing.value || submitting.value) return;
  selected.value = value;
  cancelAdvance();
  advanceTimer = setTimeout(() => {
    advanceTimer = null;
    void advance();
  }, AUTO_ADVANCE_MS);
}

function prev(): void {
  if (advancing.value || submitting.value) return;
  cancelAdvance();
  if (currentNo.value <= 1) return;
  currentNo.value -= 1;
  selected.value = answers.value[currentNo.value] ?? '';
}

function onBack() {
  uni.showModal({
    title: '退出测评？',
    content: '当前进度已自动保存，下次可继续作答。',
    success: (r) => {
      if (r.confirm) uni.navigateBack();
    },
  });
}

async function init() {
  loading.value = true;
  try {
    // 先尝试恢复会话（断点续答）
    const cached = uni.getStorageSync(`quiz_session_${quizId.value}`) as string;
    let resumed = false;
    if (cached) {
      try {
        const r = await quizApi.resume(cached);
        if (r.status === 'ongoing') {
          sessionId.value = r.sessionId;
          questions.value = r.questions;
          if (r.name) quizName.value = r.name;
          const restored: Record<number, string> = {};
          Object.entries(r.answers || {}).forEach(([key, value]) => {
            const n = Number(key);
            if (n > 0 && value?.option) restored[n] = value.option;
          });
          answers.value = restored;
          const answered = Object.keys(r.answers || {}).length;
          currentNo.value = Math.min(answered + 1, r.questions.length);
          selected.value = restored[currentNo.value] ?? '';
          resumed = true;
        }
      } catch { /* 会话失效，重新创建 */ }
    }
    if (!resumed) {
      const r = await quizApi.start(quizId.value);
      sessionId.value = r.sessionId;
      questions.value = r.questions;
      if (r.name) quizName.value = r.name;
      answers.value = {};
      selected.value = '';
      uni.setStorageSync(`quiz_session_${quizId.value}`, r.sessionId);
    }
    // v1.3：测评名交给原生导航栏显示，避免和自绘头部双层叠加
    uni.setNavigationBarTitle({ title: quizName.value || '测评中' });
  } catch (e) {
    uni.showToast({ title: '题目加载失败', icon: 'none' });
  } finally {
    loading.value = false;
  }
}

async function advance(): Promise<void> {
  if (advancing.value || submitting.value || !selected.value) return;
  advancing.value = true;
  try {
    await next();
  } finally {
    advancing.value = false;
  }
}

async function next() {
  if (!selected.value || submitting.value) return;
  submitting.value = true;
  const no = currentNo.value;
  const option = selected.value;
  const durationMs = Math.min(Date.now() - startAt, 3_600_000);
  try {
    const r = await quizApi.answer(sessionId.value, no, option, durationMs);
    if (r.interrupt) {
      // G-23 危机：本次会话起不再展示任何广告（合规硬约束）
      markSessionCrisis();
      uni.removeStorageSync(`quiz_session_${quizId.value}`);
      uni.navigateTo({ url: `/pages/quiz/risk-interrupt?message=${encodeURIComponent(r.message || '')}` });
      return;
    }
    // 后端 answer() 允许按题号覆盖答案，回退改答案后重新提交安全
    answers.value[no] = option;
    if (isLast.value) {
      const score = await quizApi.submit(sessionId.value);
      // v1.0：把本次新解锁勋章存入 store，供结果页展示即时解锁条
      quizStore.state.newBadges = score.unlockedBadges ?? [];
      uni.removeStorageSync(`quiz_session_${quizId.value}`);
      const q = encodeURIComponent(quizId.value);
      const n = encodeURIComponent(quizName.value);
      // 不把 score 对象序列化进 URL：含整段类型解读文案，编码后可达数千字符，
      // 超出小程序页面参数长度上限会被截断，导致结果页拿不到数据（v0.7.13）。
      // 结果页用 reportId 调 /q/reports/:id 取完整数据（含 method/matchPercent/reading）。
      uni.redirectTo({
        url: `/pages/quiz/result?reportId=${score.reportId || ''}&quizId=${q}&name=${n}&kind=${kind.value}`,
      });
    } else {
      currentNo.value = no + 1;
      selected.value = answers.value[currentNo.value] ?? '';
    }
  } catch (e) {
    // 错误已由请求层 toast；保留当前题与选中态供重试
  } finally {
    submitting.value = false;
  }
}

onLoad((options) => {
  // v0.7.20：上游（square/guide/result）都会 encodeURIComponent(name)，
  // 历史链路叠加后这里可能收到 %K10%20%E5%87%AF... 编码串（曾撑破顶部布局）。
  // 先用容错解码兜底，init() 成功后会用接口返回的干净 name 覆盖。
  quizId.value = safeDecodeParam(options?.quizId);
  quizName.value = safeDecodeParam(options?.name) || '测评中';
  kind.value = safeDecodeParam(options?.kind);
  if (!quizId.value) {
    // v1.3：不能只 toast + return —— loading 初始为 true 会让页面永远卡在「题目加载中…」。
    // 统一回首页让用户重新选择测评，其他历史深链也因此不再卡死。
    uni.showToast({ title: '缺少测评参数，请重新选择', icon: 'none' });
    setTimeout(() => goHome(), 600);
    return;
  }
  void init();
});

onUnload(cancelAdvance);
</script>

<style scoped>
.q-btn-ghost {
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 24rpx;
  background: #fff;
  color: #c26f42;
  border: 3rpx solid #d98657;
  font-size: 28rpx;
  font-weight: 700;
}
.q-btn-ghost[disabled] { opacity: .5; }
.progress { height: 12rpx; background: #ece5dc; border-radius: 12rpx; margin: 8rpx 4rpx 28rpx; overflow: hidden; }
.progress-bar { height: 100%; background: linear-gradient(135deg, #d98657, #e4b46a); border-radius: 12rpx; transition: width .2s; }
.question-card { min-height: 480rpx; }
.q-title { font-size: 32rpx; font-weight: 700; line-height: 1.6; margin: 20rpx 0 32rpx; }
.stem-image { width: 100%; border-radius: 18rpx; margin: 16rpx 0 24rpx; }
.option-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18rpx; }
.image-option {
  border: 3rpx solid #ece5dc; border-radius: 18rpx; padding: 16rpx;
  display: flex; flex-direction: column; align-items: center; background: #fdfaf6;
}
.image-option.selected { border-color: #d98657; background: #fdf4ec; }
.option-img { width: 100%; height: 180rpx; }
.option-label { font-size: 30rpx; font-weight: 700; color: #c26f42; margin-top: 10rpx; }
.option-list { display: flex; flex-direction: column; gap: 18rpx; }
.option-item {
  border: 3rpx solid #ece5dc; border-radius: 18rpx; padding: 24rpx;
  display: flex; align-items: center; gap: 20rpx; background: #fdfaf6;
}
.option-item.selected { border-color: #d98657; background: #fdf4ec; }
.opt-dot {
  width: 48rpx; height: 48rpx; flex: 0 0 48rpx; border-radius: 50%;
  background: #f8ede3; color: #c26f42; font-weight: 800;
  display: flex; align-items: center; justify-content: center; font-size: 24rpx;
}
.option-item.selected .opt-dot { background: #d98657; color: #fff; }
.opt-label { font-size: 28rpx; line-height: 1.5; }
/* v0.7.20：标题 flex:1 省略号，尾部（首页+计数）固定不挤，杜绝长串撑破布局 */
.q-hd-title { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.q-hd-tail { flex: 0 0 auto; display: flex; align-items: center; gap: 12rpx; }
.q-hd-home { font-size: 24rpx; color: #c26f42; padding: 6rpx 16rpx; border: 2rpx solid #e8d8c8; border-radius: 40rpx; white-space: nowrap; }
/* v1.3：单行元信息条，原生导航栏已承载返回与测评名 */
.q-meta { display: flex; align-items: center; justify-content: space-between; padding: 4rpx 0 20rpx; }
.q-meta-count { font-size: 24rpx; color: #8c8378; }
.hint { display: block; margin: 8rpx 12rpx 160rpx; line-height: 1.6; }
.bottom-bar {
  position: fixed; left: 0; right: 0; bottom: 0;
  padding: 20rpx 30rpx calc(20rpx + env(safe-area-inset-bottom));
  background: linear-gradient(to top, #f6f2ec 72%, rgba(246,242,236,0));
}
</style>
