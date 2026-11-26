<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd"><view class="hd-title">测试分类</view><view class="hd-sub">共 {{ categories.length }} 类 · 每周上新</view></view>
        <view class="me-grid">
          <view class="me-cell" v-for="c in categories" :key="c.name" @tap="onCategory(c)">
            <view class="ic" :style="{color:c.color}">{{ c.emoji }}</view><view class="lb">{{ c.name }}</view>
          </view>
        </view>
        <view class="sec-title"><text class="bar"></text>{{ activeCategory }}类热门</view>
        <view class="listcard" v-for="item in filteredItems" :key="item.quizId" @tap="onQuiz(item)">
          <view class="listcover" :style="{background:coverColor(item.kind)}">{{ item.kind === 'fun_image' ? '🧩' : item.kind === 'scale' ? '🔬' : '🌤️' }}</view>
          <view><view class="bold" style="font-size:24rpx">{{ item.name }}</view><view class="tiny">{{ item.questionCount }}题 · {{ item.testedCount ? (item.testedCount/10000).toFixed(1)+'万人测过' : '热门' }}</view></view>
          <text style="margin-left:auto;color:var(--brand)">›</text>
        </view>
        <view class="info-box" v-if="!filteredItems.length">该分类暂无测试，看看其他分类吧</view>
        <view class="info-box">🔒 趣味测试免费 · 专业量表作答免费 · 结果仅供自我探索</view>
        <view class="tabbar">
          <view class="tab" @tap="go('T01')"><text class="ico tab-ico">🏠</text>首页</view>
          <view class="tab active" @tap="go('T02')"><text class="ico tab-ico">🧭</text>分类</view>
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
import { quizApi, type QuizItem } from '@/api/quiz';

const CATEGORIES = [
  { name: '情绪', emoji: '🌤️', color: '#E8A87C' },
  { name: '性格', emoji: '🌱', color: '#8FB8A6' },
  { name: '情感', emoji: '💞', color: '#D98C8C' },
  { name: '社交', emoji: '👥', color: '#A79DCB' },
  { name: '职场', emoji: '💼', color: '#7FA8C4' },
  { name: '趣味', emoji: '🎈', color: '#E4B46A' },
  { name: '图片脑力', emoji: '🧩', color: '#6E9083' },
  { name: '专业量表', emoji: '⭐', color: '#B9A0C9' },
];
const categories = CATEGORIES;
const activeCategory = ref('情绪');
const items = ref<QuizItem[]>([]);

const filteredItems = computed(() => {
  if (activeCategory.value === '专业量表') return items.value.filter((i) => i.kind === 'scale');
  if (activeCategory.value === '图片脑力') return items.value.filter((i) => i.kind === 'fun_image');
  if (activeCategory.value === '趣味') return items.value.filter((i) => i.kind === 'fun_text');
  // 其余情绪/性格/情感/社交/职场：后端暂无细分分类，展示全部非量表趣味题
  return items.value.filter((i) => i.kind !== 'scale');
});

function coverColor(kind: string): string {
  return kind === 'scale' ? '#6E9083' : kind === 'fun_image' ? '#E4B46A' : '#E8A87C';
}
function onCategory(c: { name: string }): void {
  activeCategory.value = c.name;
}
function onQuiz(item: QuizItem): void {
  if (item.kind === 'scale') openScale(item.quizId, item);
  else openQuiz(item);
}

quizApi.list().then((r) => { items.value = r.items; }).catch((e) => console.error('[t02]', e));
</script>
