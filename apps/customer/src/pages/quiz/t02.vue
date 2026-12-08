<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd hd-brand"><image class="head-logo" :src="BRAND_LOGO" mode="aspectFit" /><view class="hd-title">分类</view><view class="hd-sub">找到适合此刻的测评</view></view>

        <!-- 一级分区切换 -->
        <view class="seg-tabs">
          <view class="seg" :class="{ on: sub === 'fun' }" @tap="switchSub('fun')">趣味测评</view>
          <view class="seg" :class="{ on: sub === 'pro' }" @tap="switchSub('pro')">专业量表</view>
        </view>

        <!-- 趣味测评 -->
        <view v-if="sub === 'fun'">
          <view class="sec-title"><text class="bar"></text>探索分类</view>
          <view class="fun-chips">
            <view
              class="fun-chip"
              v-for="c in funCategories"
              :key="c.code"
              :class="{ sel: activeFun === c.code }"
              @tap="onFun(c)"
            >
              <view class="fc-ic" :style="{ backgroundColor: c.color }">{{ c.emoji }}</view>
              <view class="fc-nm">{{ c.name }}</view>
              <view class="fc-ct">{{ c.quizzes.length ? c.quizzes.length + ' 套' : '敬请期待' }}</view>
            </view>
          </view>
          <view class="list-head">{{ activeFunName }} · {{ filteredFun.length }} 套</view>
          <view class="listcard" v-for="item in filteredFun" :key="item.quizId" @tap="onQuiz(item)">
            <image v-if="quizIcon(item.quizId)" class="listcover-img" :src="quizIcon(item.quizId)" mode="aspectFit" />
            <view v-else class="listcover" style="background:linear-gradient(135deg,#E8A87C,#D98657)">🌤️</view>
            <view><view class="bold" style="font-size:24rpx">{{ item.name }}</view><view class="tiny">{{ item.questionCount }}题 · 趣味参考非诊断</view></view>
            <text style="margin-left:auto;color:var(--brand)">›</text>
          </view>
          <view class="empty-card" v-if="!filteredFun.length">
            <view class="empty-ic">◌</view>
            <view>{{ activeFunName }} · 敬请期待</view>
            <view class="tiny" style="margin-top:8rpx">题库正在补充中</view>
          </view>
          <view class="info-box">趣味测评为轻松的自我探索，结果仅供娱乐参考，不作心理诊断。</view>
        </view>

        <!-- 专业量表 -->
        <view v-else>
          <view class="sec-title"><text class="bar"></text>人生五个阶段 · 一路关照</view>
          <view class="hint-line">从少年到银发，每个阶段都有适合你的量表 · 免费作答</view>
          <view class="stage-flow">
            <view
              class="stage-row"
              v-for="(a, i) in audiences"
              :key="a.name"
              :class="{ last: i === audiences.length - 1, sel: activeAud === a.name }"
            >
              <view class="sf-rail">
                <view class="sf-line"></view>
                <view class="sf-dot" :style="{ backgroundColor: a.tint, borderColor: a.color }">
                  <view class="sf-dot-in" :style="{ backgroundColor: a.color }"></view>
                </view>
              </view>
              <view
                class="sf-card"
                :style="{ borderColor: activeAud === a.name ? a.color : 'transparent' }"
                @tap="onAud(a)"
              >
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

          <view v-if="activeAudGroup">
            <view class="list-head">{{ activeAudGroup.stage }} · {{ activeAudGroup.label }} · 专业量表</view>
            <view class="scale-card" v-for="s in activeAudGroup.scales" :key="s.quizId" @tap="onScale(s)">
              <view class="scale-top">
                <image v-if="quizIcon(s.quizId)" class="scale-ic" :src="quizIcon(s.quizId)" mode="aspectFit" />
                <view class="scale-name">{{ s.name }}</view>
                <text class="scale-tag" :class="s.primary ? 'tag-core' : 'tag-common'">{{ s.primary ? '本阶段重点' : '通用' }}</text>
                <text style="color:var(--brand)">›</text>
              </view>
              <view class="scale-desc">{{ s.description || '专业心理量表，作答免费，结果仅供自我觉察' }}</view>
              <view class="scale-meta"><text class="pill pill-sage">{{ s.questionCount }} 题</text><text class="pill pill-gold">约 {{ s.durationMin }} 分钟</text><text class="pill pill-brand">免费作答</text></view>
            </view>
            <view class="info-box">{{ activeAudGroup.note }}</view>
          </view>
          <view class="empty-card" v-else>
            <view class="empty-ic">👆</view>
            <view>点击上方阶段，查看适合你的量表</view>
          </view>
        </view>
      </view>
    </scroll-view>
    <TabBar current="cat" />
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import TabBar from '@/components/TabBar.vue';
import { openQuiz, openScale } from '@/utils/quiz-nav';
import { quizApi, type CatalogData, type QuizItem, type FunCategory, type AudienceGroup } from '@/api/quiz';
import { quizIcon, audienceIcon } from '@/utils/quiz-icon';
import { BRAND_LOGO } from '@/utils/brand-logo';

const sub = ref<'fun' | 'pro'>('fun');
const catalog = ref<CatalogData | null>(null);
const activeFun = ref<string | null>(null);
const activeAud = ref<string | null>(null);

const funCategories = computed(() => catalog.value?.funCategories ?? []);
const audiences = computed(() => catalog.value?.audiences ?? []);

const activeFunName = computed(
  () => (activeFun.value ? funCategories.value.find((c) => c.code === activeFun.value)?.name ?? '' : '全部测评'),
);
const filteredFun = computed(() => {
  if (!activeFun.value) return catalog.value?.funQuizzes ?? [];
  const c = funCategories.value.find((x) => x.code === activeFun.value);
  return c?.quizzes ?? [];
});
const activeAudGroup = computed(() =>
  activeAud.value ? audiences.value.find((a) => a.name === activeAud.value) ?? null : null,
);

function switchSub(s: 'fun' | 'pro'): void {
  sub.value = s;
}
function onFun(c: FunCategory): void {
  activeFun.value = activeFun.value === c.code ? null : c.code;
}
function onAud(a: AudienceGroup): void {
  activeAud.value = activeAud.value === a.name ? null : a.name;
}
function onQuiz(item: QuizItem): void {
  openQuiz(item);
}
function onScale(s: QuizItem): void {
  openScale(s.quizId, s);
}

// v0.7.2：首页点分类格子/人群卡片带参进来，落地即展开对应分类的测评列表
onLoad((options) => {
  // 无参（如从底部 TabBar 进分类）回到默认视图，避免停在上次展开的分类
  sub.value = 'fun';
  activeFun.value = null;
  activeAud.value = null;
  if (!options) return;
  if (options.sub === 'fun' || options.sub === 'pro') sub.value = options.sub;
  if (options.cat) {
    sub.value = 'fun';
    activeFun.value = options.cat;
  }
  if (options.aud) {
    sub.value = 'pro';
    activeAud.value = options.aud;
  }
});

quizApi.catalog()
  .then((r) => { catalog.value = r; })
  .catch((e) => console.error('[t02] catalog failed', e));
</script>
