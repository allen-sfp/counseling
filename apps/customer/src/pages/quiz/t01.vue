<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="greeting"><image class="head-logo" :src="BRAND_LOGO" mode="aspectFit" /><view class="greeting-tx"><view class="g1">你好，今天想认识自己多一点吗？🌿</view><view class="g2">测一测、笑一笑，3 分钟给自己一点新发现</view></view></view>
        <view class="searchbar" @tap="go('T18')">🔍 搜索测评 / 量表 / 主题</view>

        <!-- 想测什么 四宫格 -->
        <view class="want-card">
          <view class="want-hd"><text class="want-t">想测什么</text><text class="want-s">从一个小问题开始，了解此刻的自己</text></view>
          <view class="want-grid">
            <view class="want-cell" v-for="w in wantToTest" :key="w.name" @tap="onWant(w)">
              <view class="want-ic" :style="{ backgroundColor: w.color, color: w.ink }">
                <image v-if="quizIcon(w.quizId)" class="want-ic-img" :src="quizIcon(w.quizId)" mode="aspectFit" />
                <text v-else>{{ w.icon }}</text>
              </view>
              <view class="want-lb">{{ w.name }}</view>
              <view class="want-sub">{{ w.quiz?.name || '题库补充中' }}</view>
            </view>
          </view>
        </view>

        <!-- 每日一问入口（v0.7.5 已下发数据，v1.1 补回首页入口条） -->
        <view class="daily-entry" @tap="go('T33')">
          <view class="de-ic">🌱</view>
          <view class="de-body">
            <view class="de-hd"><text class="de-title">每日一问</text><text class="de-pill">第 {{ daily?.dayNo || 1 }} 天</text></view>
            <view class="de-q">{{ daily?.q || '今天想问你一个小问题…' }}</view>
            <view class="de-status" v-if="dailyDone">今天已回答 · 已连续 {{ dailyStreak }} 天 ›</view>
            <view class="de-status de-todo" v-else>每天一个小问题，答完给你一句话 ›</view>
          </view>
          <view class="de-go">去回答 ›</view>
        </view>

        <!-- 情绪日记入口（v0.8.0）：首页主视觉 -->
        <view class="journal-entry" @tap="go('T34')">
          <view class="je-ic">🌿</view>
          <view class="je-body">
            <view class="je-hd"><text class="je-title">情绪日记</text><text class="je-pill">每天 1 分钟</text></view>
            <view class="je-desc">记下此刻的心情，慢慢认识自己 · 不打分，不贴标签</view>
            <view class="je-status" v-if="journalDone">今天已记录 · 已坚持 {{ journalStreak }} 天 ›</view>
            <view class="je-status je-todo" v-else>今天还没记录，点这里写下第一笔 ›</view>
          </view>
        </view>

        <!-- 趣味图鉴入口（v1.0）：直达三套新测评 + 好友互测 + 图鉴勋章 -->
        <view class="fun-entry" @tap="go('T38')">
          <view class="fe-ic">🎈</view>
          <view class="fe-body">
            <view class="fe-hd"><text class="fe-title">趣味图鉴</text><text class="fe-pill">NEW</text><text class="fe-badge" v-if="badgeTotal > 0">🏅 {{ badgeUnlocked }}/{{ badgeTotal }}</text></view>
            <view class="fe-desc">考前体质 · 职场动物 · 好友互测，解锁你的专属勋章</view>
          </view>
          <view class="fe-go">去玩 ›</view>
        </view>

        <!-- 大家都在测（v1.1）：消耗后端 home.hot 现成数据 -->
        <view class="sec-title" v-if="hotQuizzes.length"><text class="bar"></text>大家都在测 <text class="sec-more" @tap="go('T02')">发现更多 ›</text></view>
        <scroll-view v-if="hotQuizzes.length" class="hot-scroll" scroll-x>
          <view class="hot-card" v-for="h in hotQuizzes" :key="h.quizId" @tap="onHot(h)">
            <image v-if="h.coverUrl" class="hot-cover" :src="h.coverUrl" mode="aspectFill" />
            <view v-else class="hot-icon-box">
              <image v-if="quizIcon(h.quizId)" class="hot-icon" :src="quizIcon(h.quizId)" mode="aspectFit" />
              <text v-else class="hot-icon-emoji">{{ hotEmoji(h.quizId) }}</text>
            </view>
            <view class="hot-name">{{ h.name }}</view>
            <view class="hot-meta">{{ h.questionCount || 0 }} 题 · {{ h.testedCount || 0 }} 人在测</view>
          </view>
        </scroll-view>

        <!-- 找咨询师 -->
        <view class="sec-title"><text class="bar"></text>找咨询师 <text class="sec-more" @tap="go('T12')">更多 ›</text></view>
        <view class="counselor" v-for="c in counselors" :key="c.counselorId" @tap="onCounselor(c)">
          <image
            v-if="counselorAvatar(c.counselorId, c.avatarUrl)"
            class="avatar avatar-img"
            :src="counselorAvatar(c.counselorId, c.avatarUrl)"
            mode="aspectFill"
          />
          <view v-else class="avatar">{{ c.realName[0] }}</view>
          <view style="flex:1">
            <view class="c-name">{{ c.realName }}</view>
            <view class="c-title">{{ c.title || '心理咨询师' }} · {{ c.years }} 年经验</view>
            <view class="c-tags"><text class="c-tag" v-for="t in (c.tags || []).slice(0, 3)" :key="t">{{ t }}</text></view>
            <view class="tiny" style="margin-top:8rpx">{{ canBook ? '已服务 ' + c.orderCount + ' 单 · 评分 ' + (c.rating / 100).toFixed(1) : '专注倾听与陪伴 · 了解咨询师介绍' }}</view>
          </view>
          <view class="c-go" style="align-self:center;white-space:nowrap">查看 ›</view>
        </view>
        <view v-if="!counselors.length" class="tiny center" style="margin:20rpx 0">咨询师加载中…</view>

        <!-- 心理援助热线（v1.1 合规兜底）：中性引导，不做诊断/疗效承诺，点击二次确认后拨号 -->
        <view class="help-entry" @tap="onHelpline">
          <view class="he-ic">📞</view>
          <view class="he-body">
            <view class="he-title">需要找人聊聊？</view>
            <view class="he-desc">如果此刻想找人聊聊，全国心理援助热线提供 24 小时公益倾听</view>
            <view class="he-num">12356 · 是否拨打由你决定 ›</view>
          </view>
        </view>

        <view class="disclaimer">情绪日记为自我觉察工具 · 测评仅供娱乐参考 · 均不作医学诊断</view>
      </view>
    </scroll-view>
    <TabBar current="home" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import TabBar from '@/components/TabBar.vue';
import { go, goWith, openQuiz, openScale } from '@/utils/quiz-nav';
import { quizApi, type HomeData, type WantToTestItem, type QuizItem } from '@/api/quiz';
import { catalogApi, type CounselorCard } from '@/api/business';
import { ensureQuizLogin } from '@/utils/quiz-auth';
import { quizIcon } from '@/utils/quiz-icon';
import { BRAND_LOGO } from '@/utils/brand-logo';
import { canBook } from '@/utils/compliance';
import { counselorAvatar } from '@/utils/counselor-avatar';

const home = ref<HomeData | null>(null);
const wantToTest = computed(() => home.value?.wantToTest ?? []);
const daily = computed(() => home.value?.daily ?? null);
// v1.1：大家都在测（home.hot 后端已下发，此前首页没用）
const hotQuizzes = computed<QuizItem[]>(() => home.value?.hot ?? []);
// v0.6.5：与「更多」T12 完全同源（/api/c/counselors），不再用 home 里的硬编码演示数据
const counselors = ref<CounselorCard[]>([]);
// v0.8.0：情绪日记今日状态（轻量展示，失败静默不影响首页）
const journalDone = ref(false);
const journalStreak = ref(0);
// v1.1：每日一问今日作答状态 + 勋章进度（失败静默）
const dailyDone = ref(false);
const dailyStreak = ref(0);
const badgeUnlocked = ref(0);
const badgeTotal = ref(0);
/** v0.6.5：四宫格直达对应测评，不再统一跳分类页 */
function onWant(w: WantToTestItem): void {
  if (!w.quiz) {
    uni.showToast({ icon: 'none', title: `${w.name}：题库补充中` });
    return;
  }
  if (w.kind === 'scale') openScale(w.quizId, w.quiz);
  else openQuiz(w.quiz);
}
function onCounselor(c: CounselorCard): void {
  goWith('T13', { counselorId: c.counselorId });
}
function onHot(h: QuizItem): void {
  if (h.kind === 'scale') openScale(h.quizId, h);
  else openQuiz(h);
}
/** 无本地 SVG 图标的测评（多为图片题）用 emoji 占位，避免首字难看 */
const HOT_EMOJI: Record<string, string> = {
  brain_quick: '🧠',
  logic_pro: '🔢',
  focus_mini: '👀',
};
function hotEmoji(quizId: string): string {
  return HOT_EMOJI[quizId] ?? '✦';
}
/** 心理援助热线：二次确认后再拉起拨号，避免误触 */
function onHelpline(): void {
  uni.showModal({
    title: '全国心理援助热线',
    content: '即将拨打 12356，通话由运营商按标准计费。',
    confirmText: '拨打',
    cancelText: '暂不',
    success: (res) => {
      if (res.confirm) {
        uni.makePhoneCall({
          phoneNumber: '12356',
          fail: () => uni.showToast({ icon: 'none', title: '未能拨号，请手动拨打 12356' }),
        });
      }
    },
  });
}

async function load(): Promise<void> {
  try {
    home.value = await quizApi.home();
  } catch (e) {
    console.error('[t01] home load failed', e);
  }
  try {
    counselors.value = await catalogApi.counselors();
  } catch (e) {
    console.error('[t01] counselors load failed', e);
  }
  try {
    await ensureQuizLogin();
    // v0.8.0：日记今日状态（登录后才能查；失败静默，首页其余内容不受影响）
    try {
      const j = await quizApi.journalToday();
      journalDone.value = !!j.journal;
      journalStreak.value = j.streak || 0;
    } catch { /* 日记状态获取失败不影响首页 */ }
    // v1.1：每日一问今日作答态（只取轻量字段，复用 daily 接口）
    try {
      const d = await quizApi.daily();
      dailyDone.value = !!d.answeredToday;
      dailyStreak.value = d.streak || 0;
    } catch { /* 每日一问状态失败静默 */ }
    // v1.1：勋章进度（角标，失败静默）
    try {
      const b = await quizApi.badges();
      badgeUnlocked.value = b.unlocked || 0;
      badgeTotal.value = b.total || 0;
    } catch { /* 勋章进度失败静默 */ }
  } catch (e) {
    console.error('[t01] login failed', e);
  }
}
load();
</script>

<style scoped>
.avatar-img {
  display: block;
  overflow: hidden;
  background: linear-gradient(135deg, #f8ede3, #eaf2ee);
}

/* 情绪日记入口（首页主视觉） */
.journal-entry {display:flex;align-items:center;gap:18rpx;background:#EAF2EE;border:2rpx solid #CFE3D8;border-radius:26rpx;padding:24rpx;margin:24rpx 0 28rpx;cursor:pointer}
.je-ic {width:76rpx;height:76rpx;border-radius:22rpx;background:#fff;display:flex;align-items:center;justify-content:center;font-size:40rpx;flex:0 0 76rpx}
.je-body {flex:1;min-width:0}
.je-hd {display:flex;align-items:center;gap:12rpx;margin-bottom:8rpx}
.je-title {font-size:28rpx;font-weight:800;color:#2F6B52}
.je-pill {font-size:17rpx;color:#3E8565;background:#fff;border-radius:20rpx;padding:3rpx 12rpx}
.je-desc {font-size:22rpx;color:#5A6B61;line-height:1.5}
.je-status {font-size:21rpx;color:#2F6B52;margin-top:10rpx;font-weight:600}
.je-todo {color:#8A9A90;font-weight:400}

/* 每日一问入口（v1.1） */
.daily-entry {display:flex;align-items:center;gap:18rpx;background:#F5F0FA;border:2rpx solid #E3D7EF;border-radius:26rpx;padding:22rpx 24rpx;margin:0 0 24rpx;cursor:pointer}
.de-ic {width:72rpx;height:72rpx;border-radius:22rpx;background:#fff;display:flex;align-items:center;justify-content:center;font-size:36rpx;flex:0 0 72rpx}
.de-body {flex:1;min-width:0}
.de-hd {display:flex;align-items:center;gap:12rpx;margin-bottom:6rpx}
.de-title {font-size:28rpx;font-weight:800;color:#6B5A8A}
.de-pill {font-size:17rpx;color:#876BB0;background:#fff;border-radius:20rpx;padding:3rpx 12rpx}
.de-q {font-size:22rpx;color:#5F5472;line-height:1.45;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.de-status {font-size:20rpx;color:#6B5A8A;margin-top:8rpx;font-weight:600}
.de-todo {color:#9A90AB;font-weight:400}
.de-go {font-size:21rpx;color:#876BB0;white-space:nowrap;font-weight:600;align-self:center}

/* 大家都在测（v1.1） */
.hot-scroll {width:100%;white-space:nowrap;margin:0 0 28rpx}
.hot-card {display:inline-block;vertical-align:top;width:220rpx;margin-right:16rpx;background:#fff;border:2rpx solid #EDE6DC;border-radius:22rpx;padding:16rpx;cursor:pointer}
.hot-cover {display:block;width:100%;height:120rpx;border-radius:14rpx;background:#F6EFE6;margin-bottom:12rpx}
.hot-icon-box {display:flex;align-items:center;justify-content:center;width:100%;height:120rpx;border-radius:14rpx;background:#F8F3EC;margin-bottom:12rpx}
.hot-icon {width:104rpx;height:104rpx}
.hot-icon-emoji {font-size:64rpx;line-height:1}
.hot-name {font-size:23rpx;font-weight:700;color:#4A3B2E;line-height:1.4;white-space:normal;min-height:64rpx}
.hot-meta {font-size:19rpx;color:#9A8A7A;margin-top:8rpx}

/* 心理援助热线入口（v1.1 合规兜底） */
.help-entry {display:flex;align-items:center;gap:18rpx;background:#F4F7F8;border:2rpx solid #DCE5E8;border-radius:26rpx;padding:22rpx 24rpx;margin:0 0 24rpx;cursor:pointer}
.he-ic {width:68rpx;height:68rpx;border-radius:20rpx;background:#fff;display:flex;align-items:center;justify-content:center;font-size:34rpx;flex:0 0 68rpx}
.he-body {flex:1;min-width:0}
.he-title {font-size:26rpx;font-weight:700;color:#3F5A63;margin-bottom:6rpx}
.he-desc {font-size:21rpx;color:#5F747B;line-height:1.5}
.he-num {font-size:22rpx;color:#3F7A8A;font-weight:700;margin-top:10rpx}

/* 趣味图鉴入口（v1.0 社交增长） */
.fun-entry {display:flex;align-items:center;gap:18rpx;background:#FBF0E6;border:2rpx solid #F0DCC4;border-radius:26rpx;padding:24rpx;margin:0 0 28rpx;cursor:pointer}
.fe-ic {width:76rpx;height:76rpx;border-radius:22rpx;background:#fff;display:flex;align-items:center;justify-content:center;font-size:40rpx;flex:0 0 76rpx}
.fe-body {flex:1;min-width:0}
.fe-hd {display:flex;align-items:center;gap:12rpx;margin-bottom:8rpx}
.fe-title {font-size:28rpx;font-weight:800;color:#9A5B2E}
.fe-pill {font-size:17rpx;color:#B26A38;background:#fff;border-radius:20rpx;padding:3rpx 12rpx;font-weight:700}
.fe-badge {font-size:18rpx;color:#9A5B2E;background:#fff;border-radius:20rpx;padding:3rpx 12rpx;font-weight:700}
.fe-desc {font-size:22rpx;color:#8A6B52;line-height:1.5}
.fe-go {font-size:22rpx;color:#B26A38;white-space:nowrap;font-weight:600}
</style>
