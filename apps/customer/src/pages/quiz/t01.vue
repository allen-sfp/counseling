<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="greeting"><view class="g1">你好，今天想认识自己多一点吗？🌿</view><view class="g2">测一测、笑一笑，3 分钟给自己一点新发现</view></view>
        <view class="searchbar" @tap="go('T18')">🔍 搜索测试（如 情绪 / 性格 / 焦虑）</view>
        <view class="dual-tabs"><view class="dual-tab active" @tap="go('T01')">😊 轻松测</view><view class="dual-tab" @tap="go('T10')">📋 专业测</view></view>

        <view class="daily-draw" @tap="onDaily"><view class="dd-ic">🎋</view><view class="dd-tx"><view class="dd-t1">今日一签</view><view class="dd-t2">每天一签，测测今天什么"人设"在等你 ✨</view></view><view class="dd-btn">抽一签 →</view></view>

        <view class="hero" style="background:linear-gradient(135deg,#E8A87C,#D98657)" @tap="onQuiz(hero)" v-if="hero">
          <view class="hglow"></view><view class="htag">⭐ 本周主打</view><view class="hemoji">🌤️</view>
          <view class="htitle">{{ hero.name }}</view><view class="hdesc">{{ hero.questionCount }} 题 · {{ tested(hero) }}人测过 · 完全免费</view><view class="hbtn">立即测试 →</view>
        </view>

        <view class="quota-pill" @tap="go('T20')"><view class="qic">🎁</view><view class="qt">本周免费解读额度<text class="sm">专业报告可用次数 · 点此了解</text></view><view class="qn">{{ quota.remain }}<text class="sm">/{{ quota.total }} 次</text></view></view>

        <view class="sec-title"><text class="bar"></text>🔥 大家都在测<text class="sec-more" @tap="go('T02')">换一批 ↻</text></view>
        <view class="grid2">
          <view class="flow-card" v-for="(item, i) in highlights" :key="item.quizId" @tap="onQuiz(item)">
            <view class="fc-cover" :style="coverStyle(i)"><text class="fc-hot" v-if="i===0">爆</text>{{ cardEmoji(i) }}</view>
            <view class="fc-body"><view class="fc-t">{{ item.name }}</view><view class="fc-m"><text class="fc-g">{{ item.questionCount }}题 · {{ tested(item) }}在测</text></view></view>
          </view>
        </view>

        <view class="combo-strip" @tap="go('T10')"><view class="cs-emo">🎁</view><view class="cs-tx"><view class="cs-t1">专业量表 · 科学自查</view><view class="cs-t2">作答免费，完整报告可额度解锁或买断</view></view><view class="cs-go">›</view></view>

        <view class="sec-title"><text class="bar"></text>🧩 图片脑力测 <text class="pill pill-sage">特色</text></view>
        <view class="hscroll">
          <view class="tcard" v-for="(item, i) in imagePacks" :key="item.quizId" @tap="onQuiz(item)">
            <view class="tcover" :style="coverStyle(i+2)"><text class="tag">图片题</text>🧩</view>
            <view class="tbody"><view class="tname">{{ item.name }}</view><view class="tmeta">{{ item.questionCount }}题 · 图片作答</view></view>
          </view>
        </view>

        <view class="sec-title"><text class="bar"></text>🏆 本周热门榜<text class="sec-more" @tap="go('T02')">全部 ›</text></view>
        <view class="rank-row" v-for="(item, i) in hot" :key="item.quizId" @tap="onQuiz(item)">
          <view class="rank-no">{{ i+1 }}</view><view class="rank-cover" :style="coverStyle(i)">{{ cardEmoji(i) }}</view>
          <view class="rank-info"><view class="rn">{{ item.name }}</view><view class="rm">{{ item.questionCount }}题 · {{ tested(item) }}人测过</view></view>
          <text class="rank-hot" v-if="i===0">热</text><text class="rank-hot" v-else-if="i===1">新</text>
        </view>

        <view class="sec-title" v-if="professional.length"><text class="bar"></text>📋 专业测评 <text class="pill pill-brand">科学量表</text></view>
        <view class="listcard" v-for="item in professional" :key="item.quizId" @tap="onScale(item)">
          <view class="listcover" style="background:#6E9083">🔬</view>
          <view><view class="bold" style="font-size:24rpx">{{ item.name }}</view><view class="tiny">{{ item.questionCount }}题 · {{ item.durationMin || 3 }}分钟 · 作答免费</view></view>
          <text style="margin-left:auto;color:var(--brand)">›</text>
        </view>

        <view class="notice-bar" @tap="go('T10')"><view class="nb-ic">🔬</view><view class="nb-tx">专业量表<text class="b">作答免费</text>，完整报告可免费额度解锁或买断 · 了解详情</view><text style="color:var(--brand)">›</text></view>
        <view class="cta-strip" @tap="go('T12')" style="margin-top:8rpx"><view><view class="t1">心里有事？找咨询师聊聊 →</view><view class="t2">持证咨询师 · 1对1倾听</view></view><view style="font-size:40rpx">→</view></view>
        <view class="disclaimer">趣味测试仅供娱乐 · 专业测评需结合临床访谈 · 不作诊断</view>
        <view class="tabbar">
          <view class="tab active" @tap="go('T01')"><text class="ico tab-ico">🏠</text>首页</view>
          <view class="tab" @tap="go('T02')"><text class="ico tab-ico">🧭</text>分类</view>
          <view class="tab" @tap="go('T16')"><text class="ico tab-ico">💬<text class="dot"></text></text>消息</view>
          <view class="tab" @tap="go('T11')"><text class="ico tab-ico">👤</text>我的</view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { go, openQuiz, openScale } from '@/utils/quiz-nav';
import { quizApi, type QuizItem, type HomeData, type QuotaData } from '@/api/quiz';
import { ensureQuizLogin } from '@/utils/quiz-auth';

const home = ref<HomeData | null>(null);
const quota = ref<QuotaData>({ total: 3, used: 1, remain: 2, weekKey: '', rewardUsed: 0, dailyRewardCap: 2 });
const hero = computed(() => home.value?.hero ?? null);
const highlights = computed(() => home.value?.highlightCards ?? []);
const imagePacks = computed(() => home.value?.imagePacks ?? []);
const hot = computed(() => home.value?.hot ?? []);
const professional = computed(() => home.value?.professional ?? []);

const COVERS = [
  'linear-gradient(135deg,#E8A87C,#D98657)',
  'linear-gradient(135deg,#A79DCB,#8E86B8)',
  'linear-gradient(135deg,#8FB8A6,#6E9083)',
  'linear-gradient(135deg,#E4B46A,#D98657)',
];
const EMOJIS = ['🌤️', '💞', '🌱', '🌈', '🧩'];
function coverStyle(i: number): string {
  return `background:${COVERS[i % COVERS.length]}`;
}
function cardEmoji(i: number): string {
  return EMOJIS[i % EMOJIS.length];
}
function tested(item: QuizItem): string {
  const n = item.testedCount ?? 0;
  return n >= 10000 ? `${(n / 10000).toFixed(1)}万` : n > 0 ? `${n}` : '1.2万';
}

function onQuiz(item: QuizItem | null): void {
  if (item) openQuiz(item);
}
function onScale(item: QuizItem): void {
  openScale(item.quizId, item);
}
function onDaily(): void {
  if (hero.value) openQuiz(hero.value);
}

async function load(): Promise<void> {
  try {
    home.value = await quizApi.home();
    await ensureQuizLogin();
    quota.value = await quizApi.quota();
  } catch (e) {
    console.error('[t01] load failed', e);
  }
}
load();
</script>
