<template>
  <view class="proto-page">
    <!-- v1.0 互测勋章解锁浮层 -->
    <BadgeUnlockToast :keys="quizStore.state.newBadges" />
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd">
          <view class="hd-back" @tap="onBack">‹</view>
          <view class="hd-title">{{ detail?.mode === 'perspective' ? '换位思考' : '好友互测' }}</view>
        </view>

        <view v-if="loading" class="card center tiny">正在准备题目…</view>

        <template v-else-if="detail">
          <view class="intro">
            <view class="intro-tag">🤝 {{ detail.name }}</view>
            <view class="intro-title">{{ role === 'partner' ? '来看看你眼中的 TA' : '先记录你自己的答案' }}</view>
            <view class="intro-sub">
              {{ detail.disclaimer }}
            </view>
          </view>

          <!-- 进度 -->
          <view class="progress-row">
            <view class="progress-track"><view class="progress-fill" :style="{ width: progress + '%' }" /></view>
            <text class="progress-tx">{{ answeredCount }}/{{ detail.questionCount }}</text>
          </view>

          <view v-for="q in detail.questions" :key="q.no" class="card qcard">
            <view class="q-head">
              <text class="q-no">{{ String(q.no).padStart(2, '0') }}</text>
              <text class="q-text">{{ q.text }}</text>
            </view>
            <view v-if="q.dimension" class="q-dim">{{ detail.dimensionLabels?.[q.dimension] || q.dimension }}</view>
            <view class="opts">
              <view
                v-for="(o, i) in q.options"
                :key="i"
                class="opt"
                :class="{ sel: answers[String(q.no)] === o.value }"
                @tap="pick(q.no, o.value)"
              >
                <text class="k">{{ i + 1 }}</text>
                <text class="ol">{{ o.label }}</text>
              </view>
            </view>
          </view>

          <view class="card submit-card" v-if="!submitted">
            <view class="btn btn-primary" @tap="submit" :class="{ disabled: submitting || !allAnswered }">
              {{ submitting ? '提交中…' : '看看我们的结果 →' }}
            </view>
            <view class="submit-note">不分享也能完整查看你的答案，登录只为帮你保存。</view>
          </view>

          <!-- 结果 / 引导登录 -->
          <view class="card result-card" v-if="submitted && result && !result.interrupt">
            <view class="res-emoji">{{ result.reading?.emoji || '🌿' }}</view>
            <view class="res-label">{{ result.resultLabel || '你的答案已记录' }}</view>
            <view class="res-tagline" v-if="result.reading?.tagline">{{ result.reading.tagline }}</view>
            <view class="res-summary" v-if="result.reading?.summary">{{ result.reading.summary }}</view>

            <view v-if="result.dimensions?.length" class="dim-list">
              <view v-for="d in result.dimensions" :key="d.key" class="dim-row">
                <text class="dim-nm">{{ d.label }}</text>
                <view class="dim-track"><view class="dim-fill" :style="{ width: (d.score / (d.max || 5)) * 100 + '%' }" /></view>
                <text class="dim-v">{{ d.score }}/{{ d.max || 5 }}</text>
              </view>
            </view>

            <view v-if="result.needClaim" class="claim-box">
              <view class="claim-tx">登录保存这份记录，下次打开还能找到。</view>
              <view class="btn btn-primary" @tap="goLogin">登录并保存</view>
              <view class="claim-skip" @tap="claimSkipped = true">暂不登录，继续看结果</view>
            </view>

            <view class="btn btn-primary" v-if="result.bothDone && result.reportId && (!result.needClaim || claimSkipped)" @tap="goReport">
              查看我们俩的对比 →
            </view>
            <view class="wait-tx" v-else-if="!result.bothDone">
              等对方也答完，就能看到你们的对比啦。
            </view>
          </view>

          <view class="card crisis-card" v-if="submitted && result?.interrupt">
            <view class="cr-ic">🫂</view>
            <view class="cr-tx">{{ result.message }}</view>
            <view class="cr-hot">如果需要，可以拨打 12356 心理援助热线。</view>
          </view>

          <view class="share-box" v-if="role === 'self' && token">
            <view class="sb-tx">把下面的话发给好友，邀请 TA 也答一份：</view>
            <view class="sb-copy" @tap="copyInvite">我刚测了「{{ detail.name }}」，来看看你眼中的我 👉 复制这条消息，打开链接就能答</view>
            <view class="sb-path">链接：{{ invitePath }}</view>
          </view>
        </template>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { quizApi, type PairingDetail, type PairingAnswerResult } from '../../api/quiz';
import { go } from '../../utils/quiz-nav';
import { markSessionCrisis } from '../../utils/ads';
import { ensureQuizLogin } from '../../utils/quiz-auth';
import { quizStore } from '../../utils/quiz-store';
import BadgeUnlockToast from '@/components/BadgeUnlockToast.vue';

const token = ref('');
const role = ref<'self' | 'partner'>('partner');
const detail = ref<PairingDetail | null>(null);
const answers = ref<Record<string, string>>({});
const loading = ref(true);
const submitting = ref(false);
const submitted = ref(false);
const result = ref<PairingAnswerResult | null>(null);
const claimSkipped = ref(false);

const answeredCount = computed(() => Object.keys(answers.value).length);
const allAnswered = computed(
  () => !!detail.value && answeredCount.value >= detail.value.questionCount,
);
const progress = computed(() =>
  detail.value ? Math.round((answeredCount.value / detail.value.questionCount) * 100) : 0,
);
const invitePath = computed(() => `/pages/quiz/t35?token=${token.value}&role=partner`);

onMounted(async () => {
  const pages = getCurrentPages();
  const cur = pages[pages.length - 1] as { options?: Record<string, string> };
  const opt = cur?.options ?? {};
  token.value = opt.token ?? '';
  role.value = opt.role === 'self' ? 'self' : 'partner';
  claimSkipped.value = opt.claimed === '1';
  if (!token.value) {
    loading.value = false;
    uni.showToast({ title: '链接无效', icon: 'none' });
    return;
  }
  try {
    detail.value = await quizApi.pairingDetail(token.value);
  } catch (e) {
    uni.showToast({ title: (e as Error)?.message || '加载失败', icon: 'none' });
  } finally {
    loading.value = false;
  }
});

function pick(no: number, value?: string) {
  if (!value) return;
  answers.value[String(no)] = value;
}

function onBack() {
  go('T01');
}

async function submit() {
  if (!allAnswered.value || submitting.value) return;
  submitting.value = true;
  try {
    const res = await quizApi.pairingAnswer({
      token: token.value,
      role: role.value,
      answers: answers.value,
    });
    result.value = res;
    submitted.value = true;
    // v1.0：双方答完会解锁互测勋章，存入 store 供本页浮层弹出
    if (res.unlockedBadges?.length) quizStore.state.newBadges = res.unlockedBadges;
    if (res.interrupt) markSessionCrisis();
  } catch (e) {
    uni.showToast({ title: (e as Error)?.message || '提交失败', icon: 'none' });
  } finally {
    submitting.value = false;
  }
}

async function goLogin() {
  // 本环境为 mock 登录体系：静默登录后立即完成归属，无需跳登录页
  const ok = await ensureQuizLogin();
  if (!ok) {
    uni.showToast({ title: '登录失败，请重试', icon: 'none' });
    return;
  }
  try {
    const claimed = await quizApi.pairingClaim({ token: token.value, role: role.value });
    claimSkipped.value = true;
    // v1.0：游客答题登录后补解锁的勋章
    if (claimed.unlockedBadges?.length) quizStore.state.newBadges = claimed.unlockedBadges;
    uni.showToast({ title: '已保存', icon: 'none' });
  } catch (e) {
    uni.showToast({ title: (e as Error)?.message || '保存失败', icon: 'none' });
  }
}

function goReport() {
  if (!result.value?.reportId) return;
  uni.navigateTo({ url: `/pages/quiz/t36?reportId=${result.value.reportId}` });
}

function copyInvite() {
  // 体验版无剪贴板权限时静默降级，提示用户长按复制
  uni.setClipboardData?.({
    data: `${detail.value?.name || '趣味测试'} · 来测测你眼中的我：${invitePath.value}`,
    success: () => uni.showToast({ title: '已复制，发给好友吧', icon: 'none' }),
    fail: () => uni.showToast({ title: '请长按下方文字复制', icon: 'none' }),
  });
}
</script>

<style scoped>
.proto-page { min-height: 100vh; background: #F6F2EC; }
.statusbar { height: 48rpx; display: flex; justify-content: space-between; align-items: center; padding: 0 32rpx; font-size: 22rpx; color: #8B8177; }
.sb-r { letter-spacing: 2rpx; }
.screen-scroll { height: calc(100vh - 48rpx); }
.pg { padding: 0 28rpx 80rpx; }
.hd { height: 88rpx; display: flex; align-items: center; gap: 20rpx; }
.hd-back { width: 56rpx; height: 56rpx; border-radius: 50%; background: #fff; color: #6E6258; font-size: 44rpx; line-height: 52rpx; text-align: center; box-shadow: 0 4rpx 16rpx rgba(90,70,50,.06); }
.hd-title { font-size: 32rpx; font-weight: 700; color: #4A3F36; }
.card { background: #fff; border-radius: 24rpx; padding: 28rpx; margin-bottom: 20rpx; box-shadow: 0 8rpx 24rpx rgba(90,70,50,.05); }
.center { text-align: center; }
.tiny { font-size: 26rpx; color: #8B8177; }
.intro { padding: 24rpx 8rpx 28rpx; }
.intro-tag { font-size: 24rpx; color: #C77A4E; font-weight: 600; }
.intro-title { font-size: 44rpx; font-weight: 800; color: #3E342C; margin-top: 12rpx; }
.intro-sub { font-size: 24rpx; color: #9A8F84; line-height: 1.7; margin-top: 14rpx; }
.progress-row { display: flex; align-items: center; gap: 16rpx; margin-bottom: 24rpx; }
.progress-track { flex: 1; height: 10rpx; border-radius: 10rpx; background: #EAE3DA; overflow: hidden; }
.progress-fill { height: 100%; background: linear-gradient(90deg,#E8B98A,#C77A4E); border-radius: 10rpx; transition: width .2s; }
.progress-tx { font-size: 22rpx; color: #9A8F84; }
.qcard { padding: 30rpx 28rpx; }
.q-head { display: flex; align-items: flex-start; gap: 16rpx; }
.q-no { font-size: 24rpx; color: #C9BFB4; font-weight: 700; padding-top: 4rpx; }
.q-text { flex: 1; font-size: 30rpx; color: #45392F; font-weight: 600; line-height: 1.5; }
.q-dim { margin: 12rpx 0 0 40rpx; font-size: 22rpx; color: #C77A4E; }
.opts { margin-top: 22rpx; }
.opt { display: flex; align-items: center; gap: 18rpx; padding: 20rpx 22rpx; border-radius: 16rpx; background: #F8F4EE; margin-bottom: 14rpx; border: 2rpx solid transparent; }
.opt.sel { background: #FDF0E4; border-color: #C77A4E; }
.k { width: 40rpx; height: 40rpx; border-radius: 50%; background: #EDE5DB; color: #8B7F73; font-size: 22rpx; line-height: 40rpx; text-align: center; flex-shrink: 0; }
.opt.sel .k { background: #C77A4E; color: #fff; }
.ol { font-size: 27rpx; color: #5A4E43; line-height: 1.5; }
.submit-card { padding: 28rpx; }
.btn { height: 88rpx; border-radius: 20rpx; display: flex; align-items: center; justify-content: center; font-size: 30rpx; font-weight: 700; }
.btn-primary { background: linear-gradient(135deg,#D98C5F,#BE6E43); color: #fff; }
.btn.disabled { opacity: .45; }
.submit-note { text-align: center; font-size: 22rpx; color: #A79C91; margin-top: 18rpx; }
.result-card { text-align: center; padding: 40rpx 28rpx; }
.res-emoji { font-size: 96rpx; line-height: 1.2; }
.res-label { font-size: 40rpx; font-weight: 800; color: #3E342C; margin-top: 12rpx; }
.res-tagline { font-size: 26rpx; color: #C77A4E; margin-top: 10rpx; font-weight: 600; }
.res-summary { font-size: 26rpx; color: #7A6E63; line-height: 1.8; margin-top: 20rpx; text-align: left; }
.dim-list { margin-top: 26rpx; }
.dim-row { display: flex; align-items: center; gap: 16rpx; margin-bottom: 14rpx; }
.dim-nm { width: 150rpx; font-size: 24rpx; color: #6E6258; text-align: left; }
.dim-track { flex: 1; height: 12rpx; border-radius: 12rpx; background: #EDE5DB; overflow: hidden; }
.dim-fill { height: 100%; background: #C77A4E; border-radius: 12rpx; }
.dim-v { width: 70rpx; font-size: 22rpx; color: #9A8F84; }
.claim-box { margin: 30rpx 0 20rpx; padding: 24rpx; border-radius: 18rpx; background: #FBF6EF; }
.claim-tx { font-size: 25rpx; color: #6E6258; margin-bottom: 18rpx; }
.claim-skip { font-size: 23rpx; color: #A79C91; margin-top: 18rpx; text-decoration: underline; }
.wait-tx { font-size: 25rpx; color: #9A8F84; margin-top: 20rpx; }
.crisis-card { text-align: center; padding: 40rpx 28rpx; }
.cr-ic { font-size: 72rpx; }
.cr-tx { font-size: 28rpx; color: #5A4E43; line-height: 1.7; margin-top: 16rpx; }
.cr-hot { font-size: 24rpx; color: #C77A4E; margin-top: 20rpx; }
.share-box { padding: 24rpx; border-radius: 20rpx; background: #EFE7DC; margin-top: 24rpx; }
.sb-tx { font-size: 24rpx; color: #7A6E63; margin-bottom: 14rpx; }
.sb-copy { padding: 20rpx; border-radius: 14rpx; background: #fff; font-size: 25rpx; color: #5A4E43; line-height: 1.6; }
.sb-path { font-size: 20rpx; color: #A79C91; margin-top: 12rpx; word-break: break-all; }
</style>
