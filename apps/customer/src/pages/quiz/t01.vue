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

        <!-- 每日一问：v0.7.5 瘦身为入口条，答题进独立页 T33 -->
        <view class="daily-entry" @tap="go('T33')">
          <view class="de-ic">🌿</view>
          <view class="de-body">
            <view class="de-hd"><text class="de-title">今日一问</text><text class="de-pill">1 分钟</text></view>
            <view class="de-q">{{ dailyQuestion.q }}</view>
          </view>
          <text class="de-arrow">›</text>
        </view>

        <!-- 趣味测评 -->
        <view class="sec-title"><text class="bar"></text>趣味测评 <text class="sec-more" @tap="go('T02')">全部 ›</text></view>
        <view class="fun-chips">
          <view class="fun-chip" v-for="c in funCategories" :key="c.code" @tap="onFunCategory(c)">
            <view class="fc-ic" :style="{ backgroundColor: c.color }">{{ c.emoji }}</view>
            <view class="fc-nm">{{ c.name }}</view>
            <view class="fc-ct">{{ c.quizzes.length ? c.quizzes.length + ' 套' : '待补充' }}</view>
          </view>
        </view>

        <!-- 专业量表 -->
        <view class="sec-title"><text class="bar"></text>专业量表 <text class="pill pill-sage">科学量表</text></view>
        <view class="stage-flow compact">
          <view
            class="stage-row"
            v-for="(a, i) in audiences"
            :key="a.name"
            :class="{ last: i === audiences.length - 1 }"
          >
            <view class="sf-rail">
              <view class="sf-line"></view>
              <view class="sf-dot" :style="{ backgroundColor: a.tint, borderColor: a.color }">
                <view class="sf-dot-in" :style="{ backgroundColor: a.color }"></view>
              </view>
            </view>
            <view class="sf-card" @tap="onAudience(a)">
              <view class="sf-ic sf-ic-img" :style="{ backgroundColor: a.tint }">
                <image v-if="audienceIcon(a.name)" class="sf-ic-img-el" :src="audienceIcon(a.name)" mode="aspectFit" />
                <text v-else>{{ a.icon }}</text>
              </view>
              <view class="sf-tx">
                <view class="sf-top">
                  <text class="sf-stage" :style="{ backgroundColor: a.tint, color: a.color }">{{ a.stage }}</text>
                  <text class="sf-nm">{{ a.label }}</text>
                </view>
                <view class="sf-ds">{{ a.desc }}</view>
                <view class="sf-meta">
                  <text class="sf-primary">{{ a.primaryCount }} 个重点</text>
                  <text class="sf-total">共 {{ a.scales.length }} 个量表</text>
                </view>
              </view>
              <view class="sf-arrow" :style="{ color: a.color }">›</view>
            </view>
          </view>
        </view>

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

        <view class="disclaimer">趣味测评仅供娱乐参考 · 专业量表为自我觉察工具 · 均不作医学诊断</view>
      </view>
    </scroll-view>
    <TabBar current="home" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import TabBar from '@/components/TabBar.vue';
import { go, goWith, openQuiz, openScale } from '@/utils/quiz-nav';
import { quizApi, type HomeData, type FunCategory, type AudienceGroup, type WantToTestItem } from '@/api/quiz';
import { catalogApi, type CounselorCard } from '@/api/business';
import { ensureQuizLogin } from '@/utils/quiz-auth';
import { quizIcon, audienceIcon } from '@/utils/quiz-icon';
import { BRAND_LOGO } from '@/utils/brand-logo';
import { canBook } from '@/utils/compliance';
import { counselorAvatar } from '@/utils/counselor-avatar';

const home = ref<HomeData | null>(null);
const wantToTest = computed(() => home.value?.wantToTest ?? []);
const funCategories = computed(() => home.value?.funCategories ?? []);
const audiences = computed(() => home.value?.audiences ?? []);
// v0.6.5：与「更多」T12 完全同源（/api/c/counselors），不再用 home 里的硬编码演示数据
const counselors = ref<CounselorCard[]>([]);
// v0.7.5：每日一问只显示今日题干，答题进独立页 T33
const dailyQuestion = computed(() => home.value?.daily ?? { q: '今天想和你好好聊一句', questionId: '', tag: '', options: [] });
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
/** v0.7.2：趣味分类直达分类页并自动展开该分类的测评列表 */
function onFunCategory(c: FunCategory): void {
  if (!c.quizzes.length) {
    uni.showToast({ icon: 'none', title: `${c.name}：题库补充中` });
    return;
  }
  goWith('T02', { sub: 'fun', cat: c.code });
}
/** v0.7.2：专业人群直达分类页并自动展开该人群的量表列表 */
function onAudience(a: AudienceGroup): void {
  goWith('T02', { sub: 'pro', aud: a.name });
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
</style>
