<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg" v-if="loading"><view class="tiny center" style="margin-top:200rpx">测评说明加载中…</view></view>
      <view class="pg" v-else>
        <view class="gd-cover"><view class="gd-cglow"></view><view class="gd-cemoji">🔬</view></view>
        <view class="gd-info"><view class="row" style="justify-content:space-between"><view class="gd-name">{{ guide?.name || '专业测评' }}</view><text class="pill pill-sage">作答免费</text></view>
        <view class="gd-sub">{{ guide?.description || '科学量表 · 严谨 · 有边界' }}</view>
        <view class="gd-meta"><text><i></i>共 {{ guide?.questionCount || 0 }} 道题</text><text><i></i>约 {{ guide?.durationMin || 2 }} 分钟</text><text><i></i>科学量表</text></view></view>

        <view class="gd-sec" v-for="sec in guide?.sections" :key="sec.key">
          <view class="gd-no">{{ String(sec.no).padStart(2,'0') }}</view>
          <view class="gd-h">/ {{ sectionTitle(sec.key) }} /</view>
          <view class="gd-p" v-for="(p, i) in sec.paragraphs" :key="i">{{ p }}</view>
        </view>

        <view class="disclaimer">{{ guide?.disclaimer || '测评仅供自我觉察参考 · 不构成医学诊断 · 数据加密保存' }}</view>
        <view class="gd-cta"><view class="btn btn-primary" @tap="onStart">开始测评 →</view></view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { go, startPlay } from '@/utils/quiz-nav';
import { quizStore } from '@/utils/quiz-store';
import { quizApi, type GuideDetail } from '@/api/quiz';

const guide = ref<GuideDetail | null>(null);
const loading = ref(true);

function sectionTitle(key: string): string {
  return { intro: '测评介绍', theory: '测评理论', notice: '测评须知' }[key] ?? key;
}

function onStart(): void {
  startPlay('scale');
}

async function load(): Promise<void> {
  try {
    const scaleId = quizStore.state.scaleId || 'gad7';
    guide.value = await quizApi.guide(scaleId);
    if (quizStore.state.current) {
      quizStore.state.current.name = guide.value.name;
      quizStore.state.current.questionCount = guide.value.questionCount;
    }
  } catch (e) {
    console.error('[t30] guide load failed', e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);
</script>
