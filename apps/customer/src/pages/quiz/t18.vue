<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <input class="searchbar" style="margin-top:12rpx" v-model="keyword" placeholder="🔍 输入测试名称 / 分类" @confirm="doSearch" />
        <view class="btn btn-primary" style="margin-top:16rpx" @tap="doSearch">搜索</view>
        <view class="sec-title"><text class="bar"></text>热门搜索</view>
        <view class="row" style="flex-wrap:wrap;gap:16rpx">
          <text class="pill pill-brand" v-for="k in hotKeys" :key="k" @tap="searchKey(k)">{{ k }}</text>
        </view>
        <view class="sec-title"><text class="bar"></text>搜索结果</view>
        <view class="listcard" v-for="item in results" :key="item.quizId" @tap="onQuiz(item)">
          <view class="listcover" :style="{backgroundColor: item.kind==='fun_image'?'#6E9083':item.kind==='scale'?'#4F7367':'#E8A87C'}">{{ item.kind==='fun_image'?'🧩':item.kind==='scale'?'🔬':'🌤️' }}</view>
          <view><view class="bold" style="font-size:24rpx">{{ item.name }}</view><view class="tiny">{{ item.kind==='scale'?'专业量表':'趣味' }} · {{ item.questionCount }}题</view></view>
        </view>
        <view v-if="searched && !results.length" class="tiny center" style="margin-top:40rpx">没有找到相关测试，换个关键词试试</view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { openQuiz, openScale } from '@/utils/quiz-nav';
import { quizApi, type QuizItem } from '@/api/quiz';

const keyword = ref('');
const all = ref<QuizItem[]>([]);
const results = ref<QuizItem[]>([]);
const searched = ref(false);
const hotKeys = ['情绪天气', '焦虑自测', '治愈系人格', '脑力挑战', '社交电量'];

function doSearch(): void {
  const kw = keyword.value.trim().toLowerCase();
  searched.value = true;
  if (!kw) { results.value = all.value.slice(0, 5); return; }
  results.value = all.value.filter((i) =>
    i.name.toLowerCase().includes(kw) || (i.category || '').toLowerCase().includes(kw),
  );
}
function searchKey(k: string): void {
  keyword.value = k;
  doSearch();
}
function onQuiz(item: QuizItem): void {
  if (item.kind === 'scale') openScale(item.quizId, item);
  else openQuiz(item);
}

onMounted(async () => {
  try {
    const res = await quizApi.list();
    all.value = res.items;
    results.value = all.value.slice(0, 5);
  } catch (e) {
    console.error('[t18]', e);
  }
});
</script>
