<template>
  <view class="proto-page">
    <!-- v1.0 打卡/记录勋章解锁浮层 -->
    <BadgeUnlockToast :keys="quizStore.state.newBadges" />
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><view class="hd-back" @tap="onBack">‹</view><view class="hd-title">情绪日记</view></view>

        <view v-if="loading" class="card center tiny">正在准备今天的内容…</view>

        <view v-else-if="!today" class="card center tiny">
          <view>今天的内容暂时没准备好，请稍后再试。</view>
          <view class="btn btn-primary" style="margin-top:20rpx" @tap="load">重新加载</view>
        </view>

        <template v-else>
          <!-- 区块 A：今天的小问题（复用每日一问） -->
          <view class="daily-hero">
            <view class="dh-tag">🌿 今天的小问题 · {{ today.date }}</view>
            <view class="dh-streak" v-if="today.daily.streak > 0">已连续打卡 {{ today.daily.streak }} 天</view>
            <view class="dh-q">{{ today.daily.q }}</view>
            <view class="dh-sub">每天一个小问题，答完给你一句话。不打分、不贴标签。</view>
          </view>

          <view class="card" v-if="!today.daily.answeredToday">
            <view
              class="opt"
              v-for="(o, i) in today.daily.options"
              :key="i"
              :class="{ sel: dailySelected === i }"
              @tap="onPickDaily(i)"
            >
              <text class="k">{{ i + 1 }}</text>{{ o.label }}
            </view>
            <view class="btn btn-primary" @tap="onDailySubmit" :class="{ disabled: submittingDaily || dailySelected < 0 }">
              {{ submittingDaily ? '提交中…' : '选出我的答案 →' }}
            </view>
          </view>
          <view class="echo-card" v-else-if="today.daily.echo">
            <view class="echo-ic">🌿</view>
            <view class="echo-tx">{{ today.daily.echo }}</view>
            <view class="echo-sub">这是今天属于你的一个小答案。</view>
          </view>

          <!-- 区块 B：今日心情记录（标准版） -->
          <view class="sec-title"><text class="bar"></text>今天的心情</view>
          <view class="card journal-card">
            <view class="field-label">此刻的情绪</view>
            <view class="emotion-grid">
              <view
                class="emotion-cell"
                v-for="e in EMOTIONS"
                :key="e.key"
                :class="{ sel: form.emotion === e.key }"
                @tap="form.emotion = e.key"
              >
                <text class="em-ic">{{ e.emoji }}</text>
                <text class="em-nm">{{ e.label }}</text>
              </view>
            </view>

            <view class="field-label">这份情绪有多强</view>
            <view class="intensity-row">
              <view
                class="dot"
                v-for="n in 5"
                :key="n"
                :class="{ on: form.intensity >= n }"
                @tap="form.intensity = n"
              />
              <text class="intensity-tx">{{ intensityLabel }}</text>
            </view>

            <view class="field-label">今天发生了什么 <text class="optional">（可留空）</text></view>
            <textarea
              class="content-input"
              v-model="form.content"
              maxlength="500"
              placeholder="写下一两句话，记下此刻的自己…"
              placeholder-style="color:#B8AFA5"
            />

            <view class="field-label">和什么有关 <text class="optional">（可多选）</text></view>
            <view class="tag-row">
              <view
                class="tag"
                v-for="t in TAGS"
                :key="t"
                :class="{ sel: form.tags.includes(t) }"
                @tap="toggleTag(t)"
              >{{ t }}</view>
            </view>

            <view class="btn btn-primary save-btn" @tap="onSave" :class="{ disabled: submitting || !form.emotion }">
              {{ submitting ? '保存中…' : (today.journal ? '更新今天的记录 →' : '保存今天的心情 →') }}
            </view>
            <view class="save-note">仅自己可见 · 每天一条，可随时修改</view>
          </view>

          <!-- 区块 C：情绪回看（轻量洞察） -->
          <view class="sec-title"><text class="bar"></text>情绪回看</view>
          <view class="card insight-card">
            <view class="ins-summary" v-if="insight.total > 0">
              近 {{ insight.days }} 天记录了 {{ insight.total }} 天
            </view>
            <view class="ins-empty" v-else>还没有记录，写下第一篇后这里会慢慢丰富起来。</view>
            <template v-if="insight.total > 0">
              <view class="ins-sub">情绪分布</view>
              <view class="ins-row" v-for="d in insight.distribution" :key="d.emotion">
                <text class="ins-name">{{ emotionLabel(d.emotion) }}</text>
                <view class="ins-bar"><view class="ins-bar-fill" :style="{ width: barWidth(d.count) }" /></view>
                <text class="ins-count">{{ d.count }} 次</text>
              </view>
              <view class="ins-sub" v-if="insight.topTags.length">常被提及</view>
              <view class="ins-tags">
                <text class="ins-tag" v-for="t in insight.topTags" :key="t.tag">{{ t.tag }} · {{ t.count }} 次</text>
              </view>
              <view class="ins-note">以上只是对你记录的描述，不是评价或诊断。</view>
            </template>
          </view>

          <!-- v0.9 激励视频：完全自愿的可选入口，看与不看都不影响任何功能 -->
          <view class="ad-reward" v-if="rewardAdReady">
            <view class="ra-tx">
              <view class="ra-title">给今天的自己一句鼓励</view>
              <view class="ra-sub">自愿看一小段广告，解锁一句话（不看也没关系）</view>
            </view>
            <view class="ra-btn" @tap="onWatchReward">{{ rewardWatching ? '加载中…' : '看一看' }}</view>
          </view>
          <view class="ad-reward-result" v-if="rewardLine">
            <text class="rar-ic">🌱</text>
            <text class="rar-tx">{{ rewardLine }}</text>
          </view>

          <!-- 区块 D：合规与隐私 -->
          <view class="diary-disclaimer">
            情绪日记是自我觉察工具，不构成心理诊断或治疗建议。<br />
            如果写下让自己担心的内容，我们会先陪你停下来，并提示你联系可信的人或拨打 12356。<br />
            你的记录仅自己可见。
          </view>
        </template>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { go } from '@/utils/quiz-nav';
import { ensureQuizLogin } from '@/utils/quiz-auth';
import { quizStore } from '@/utils/quiz-store';
import { adsReady, showRewardedAd, markSessionCrisis } from '@/utils/ads';
import BadgeUnlockToast from '@/components/BadgeUnlockToast.vue';

/** 看完激励视频解锁的鼓励语（固定文案池，不涉及诊断/疗效承诺） */
const REWARD_LINES = [
  '愿意记录情绪的你，已经在好好照顾自己了。',
  '慢一点也没关系，你走得每一步都算数。',
  '今天的感受只是今天的，它会过去。',
  '你已经很努力了，允许自己歇一会儿。',
  '被看见的情绪，就已经轻了一半。',
];
import {
  quizApi,
  type JournalToday,
  type JournalInsight,
  type DailyCheckinResult,
  type JournalSaveResult,
} from '@/api/quiz';

const EMOTIONS = [
  { key: 'happy', emoji: '😊', label: '开心' },
  { key: 'calm', emoji: '😌', label: '平静' },
  { key: 'hopeful', emoji: '🤗', label: '期待' },
  { key: 'relaxed', emoji: '☺️', label: '放松' },
  { key: 'tired', emoji: '😴', label: '疲惫' },
  { key: 'anxious', emoji: '😟', label: '焦虑' },
  { key: 'down', emoji: '😔', label: '低落' },
  { key: 'irritable', emoji: '😤', label: '烦躁' },
];
const TAGS = ['工作', '家庭', '睡眠', '关系', '身体', '其他'];

const loading = ref(true);
const today = ref<JournalToday | null>(null);
const insight = ref<JournalInsight>({ days: 7, total: 0, distribution: [], topTags: [] });
const dailySelected = ref(-1);
const submittingDaily = ref(false);
const submitting = ref(false);
const form = ref({ emotion: '', intensity: 1, content: '', tags: [] as string[] });
const rewardWatching = ref(false);
const rewardLine = ref('');
const rewardAdReady = computed(() => adsReady('rewarded'));

const intensityLabel = computed(() => ['', '一点点', '轻微', '中等', '比较强', '非常强'][form.value.intensity] || '');

function emotionLabel(key: string): string {
  return EMOTIONS.find((e) => e.key === key)?.label || key;
}

function barWidth(count: number): string {
  const max = Math.max(1, ...insight.value.distribution.map((d) => d.count));
  return `${Math.round((count / max) * 100)}%`;
}

function toggleTag(t: string): void {
  const list = form.value.tags;
  const i = list.indexOf(t);
  if (i >= 0) list.splice(i, 1);
  else list.push(t);
}

function onBack(): void {
  go('T01');
}

function onPickDaily(i: number): void {
  if (today.value?.daily.answeredToday) return;
  dailySelected.value = i;
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    await ensureQuizLogin();
    const [j, ins] = await Promise.all([quizApi.journalToday(), quizApi.journalInsight(7)]);
    today.value = j;
    insight.value = ins;
    dailySelected.value = j.daily.myOptionIndex ?? -1;
    if (j.journal) {
      form.value = {
        emotion: j.journal.emotion,
        intensity: j.journal.intensity,
        content: j.journal.content || '',
        tags: [...(j.journal.tags || [])],
      };
    } else {
      form.value = { emotion: '', intensity: 1, content: '', tags: [] };
    }
  } catch (e) {
    console.error('[t34] load failed', e);
    today.value = null;
  } finally {
    loading.value = false;
  }
}

async function onDailySubmit(): Promise<void> {
  if (!today.value || submittingDaily.value || dailySelected.value < 0) return;
  submittingDaily.value = true;
  try {
    const r: DailyCheckinResult = await quizApi.dailyCheckin(
      today.value.daily.questionId,
      dailySelected.value,
    );
    today.value = {
      ...today.value,
      daily: {
        ...today.value.daily,
        answeredToday: true,
        myOptionIndex: r.optionIndex,
        echo: r.echo,
        streak: r.streak,
      },
    };
    if (r.unlockedBadges?.length) quizStore.state.newBadges = r.unlockedBadges;
    else uni.showToast({ icon: 'success', title: `已打卡 · 连续 ${r.streak} 天` });
  } catch (e) {
    console.error('[t34] daily checkin failed', e);
    uni.showToast({ icon: 'none', title: '提交失败，请重试' });
  } finally {
    submittingDaily.value = false;
  }
}

async function onSave(): Promise<void> {
  if (!form.value.emotion || submitting.value) return;
  submitting.value = true;
  try {
    const r: JournalSaveResult = await quizApi.journalSave({
      emotion: form.value.emotion,
      intensity: form.value.intensity,
      content: form.value.content,
      tags: form.value.tags,
    });
    if (r.blocked) {
      markSessionCrisis();
      uni.showModal({
        title: '先陪你停一下',
        content: r.message || '请联系可信的人或拨打 12356。',
        showCancel: false,
        confirmText: '我知道了',
      });
      return;
    }
    if (r.journal) {
      today.value = today.value ? { ...today.value, journal: r.journal } : today.value;
    }
    if (r.unlockedBadges?.length) quizStore.state.newBadges = r.unlockedBadges;
    else uni.showToast({ icon: 'success', title: '已保存今天的心情' });
    const ins = await quizApi.journalInsight(7);
    insight.value = ins;
  } catch (e) {
    console.error('[t34] save failed', e);
    uni.showToast({ icon: 'none', title: '保存失败，请重试' });
  } finally {
    submitting.value = false;
  }
}

/** 激励视频：完全自愿，只有完整看完才发鼓励语；失败静默，不打扰用户 */
async function onWatchReward(): Promise<void> {
  if (rewardWatching.value) return;
  rewardWatching.value = true;
  try {
    const completed = await showRewardedAd();
    if (completed) {
      // 仅完整看完才解锁，避免"没看广告也发奖励"的虚假激励
      rewardLine.value = REWARD_LINES[Math.floor(Math.random() * REWARD_LINES.length)];
    }
  } catch {
    // 静默降级：广告组件异常不影响日记页
  } finally {
    rewardWatching.value = false;
  }
}

onShow(load);
</script>

<style scoped>
.hd {display:flex;align-items:center;gap:16rpx;padding:8rpx 0 24rpx}
.hd-back {font-size:48rpx;line-height:1;color:#8A8078;width:48rpx}
.hd-title {font-size:32rpx;font-weight:800;color:#3A3531}
.journal-card {padding:28rpx}
.field-label {font-size:24rpx;font-weight:700;color:#3A3531;margin:8rpx 0 16rpx}
.optional {font-size:20rpx;color:#A9A19A;font-weight:400}
.emotion-grid {display:grid;grid-template-columns:repeat(4,1fr);gap:12rpx;margin-bottom:28rpx}
.emotion-cell {text-align:center;padding:16rpx 4rpx;border:3rpx solid #ECE5DC;border-radius:20rpx;cursor:pointer;transition:.12s}
.emotion-cell.sel {border-color:#3E8565;background:#EAF2EE}
.em-ic {display:block;font-size:40rpx;line-height:1.2}
.em-nm {display:block;font-size:20rpx;color:#7A726A;margin-top:6rpx}
.emotion-cell.sel .em-nm {color:#2F6B52;font-weight:700}
.intensity-row {display:flex;align-items:center;gap:14rpx;margin-bottom:28rpx}
.dot {width:34rpx;height:34rpx;border-radius:50%;background:#ECE5DC;cursor:pointer;transition:.12s}
.dot.on {background:#3E8565}
.intensity-tx {font-size:21rpx;color:#8A8078;margin-left:8rpx}
.content-input {width:100%;min-height:140rpx;background:#FBF8F4;border:2rpx solid #ECE5DC;border-radius:18rpx;padding:18rpx;font-size:24rpx;color:#3A3531;line-height:1.6;margin-bottom:28rpx}
.tag-row {display:flex;flex-wrap:wrap;gap:12rpx;margin-bottom:28rpx}
.tag {font-size:22rpx;color:#7A726A;background:#F4EEE6;border-radius:24rpx;padding:10rpx 22rpx;cursor:pointer}
.tag.sel {background:#3E8565;color:#fff}
.save-btn {margin-top:8rpx}
.save-note {text-align:center;font-size:19rpx;color:#A9A19A;margin-top:14rpx}
.insight-card {padding:28rpx}
.ins-summary {font-size:24rpx;color:#3A3531;font-weight:700;margin-bottom:16rpx}
.ins-empty {font-size:22rpx;color:#A9A19A;line-height:1.6}
.ins-sub {font-size:22rpx;color:#7A726A;margin:16rpx 0 12rpx}
.ins-row {display:flex;align-items:center;gap:12rpx;margin-bottom:10rpx}
.ins-name {font-size:21rpx;color:#5A534B;width:80rpx;flex:0 0 80rpx}
.ins-bar {flex:1;height:14rpx;background:#F0EBE4;border-radius:8rpx;overflow:hidden}
.ins-bar-fill {height:100%;background:#3E8565;border-radius:8rpx}
.ins-count {font-size:19rpx;color:#A9A19A;width:70rpx;text-align:right}
.ins-tags {display:flex;flex-wrap:wrap;gap:10rpx}
.ins-tag {font-size:20rpx;color:#3E8565;background:#EAF2EE;border-radius:20rpx;padding:8rpx 16rpx}
.ins-note {font-size:18rpx;color:#B0A79E;line-height:1.5;margin-top:18rpx}
.diary-disclaimer {font-size:19rpx;color:#A9A19A;line-height:1.7;text-align:center;padding:24rpx 12rpx 12rpx}
.ad-reward {display:flex;align-items:center;justify-content:space-between;gap:16rpx;background:#FBF8F4;border:2rpx solid #ECE5DC;border-radius:20rpx;padding:20rpx 24rpx;margin-top:20rpx}
.ra-title {font-size:24rpx;color:#3A3531;font-weight:700}
.ra-sub {font-size:19rpx;color:#A9A19A;margin-top:6rpx;line-height:1.5}
.ra-btn {flex:0 0 auto;font-size:22rpx;color:#3E8565;border:2rpx solid #3E8565;border-radius:24rpx;padding:10rpx 24rpx}
.ad-reward-result {display:flex;align-items:flex-start;gap:12rpx;background:#EAF2EE;border-radius:20rpx;padding:20rpx 24rpx;margin-top:16rpx}
.rar-ic {font-size:32rpx;line-height:1.2}
.rar-tx {font-size:23rpx;color:#3E8565;line-height:1.6;flex:1}
</style>
