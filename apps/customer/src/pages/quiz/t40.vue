<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd">
          <view class="hd-back" @tap="onBack">‹</view>
          <view class="hd-title">我的收藏</view>
        </view>

        <view v-if="loading" class="card center tiny">正在加载收藏…</view>

        <template v-else-if="items.length">
          <view class="fav-tip">收藏的测评都在这里 · 点击继续探索</view>
          <view class="fav-card" v-for="f in items" :key="f.quizId">
            <view class="fc-main" @tap="onOpen(f)">
              <image v-if="quizIcon(f.quizId)" class="fc-icon" :src="quizIcon(f.quizId)" mode="aspectFit" />
              <view v-else class="fc-icon fc-ph">{{ emoji(f) }}</view>
              <view class="fc-body">
                <view class="fc-name">{{ f.name }}</view>
                <view class="fc-meta">{{ f.questionCount || 0 }} 题 · {{ kindLabel(f.kind) }}</view>
                <view class="fc-desc" v-if="f.description">{{ f.description }}</view>
              </view>
              <view class="fc-arrow">›</view>
            </view>
            <view class="fc-del" @tap="onRemove(f)">取消收藏</view>
          </view>
          <view class="tiny center" style="margin-top:30rpx">共 {{ items.length }} 个收藏</view>
        </template>

        <view v-else class="card empty-card">
          <view class="empty-ic">⭐</view>
          <view class="empty-title">还没有收藏的测评</view>
          <view class="empty-sub">在测评详情页点右上角 ☆，就能把它收进这里</view>
          <view class="btn btn-primary empty-btn" @tap="onGoHome">去首页逛逛</view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { favoriteApi, type FavoriteItem } from '@/api/favorite';
import { quizIcon } from '@/utils/quiz-icon';
import { openQuiz, openScale, goHome } from '@/utils/quiz-nav';
import { ensureQuizLogin } from '@/utils/quiz-auth';

const items = ref<FavoriteItem[]>([]);
const loading = ref(true);

function kindLabel(kind: string): string {
  return kind === 'scale' ? '专业量表' : kind === 'fun_image' ? '图片趣测' : '轻松趣测';
}
function emoji(f: FavoriteItem): string {
  return f.kind === 'scale' ? '🔬' : f.kind === 'fun_image' ? '🧩' : '🌤️';
}
function onBack(): void {
  uni.navigateBack({ fail: () => goHome() });
}
function onGoHome(): void {
  goHome();
}
function onOpen(f: FavoriteItem): void {
  if (f.kind === 'scale') openScale(f.quizId, f);
  else openQuiz(f);
}
function onRemove(f: FavoriteItem): void {
  uni.showModal({
    title: '取消收藏',
    content: `不再收藏「${f.name}」？`,
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await favoriteApi.remove(f.quizId);
        items.value = items.value.filter((x) => x.quizId !== f.quizId);
        uni.showToast({ title: '已取消收藏', icon: 'none' });
      } catch {
        uni.showToast({ title: '操作失败，请重试', icon: 'none' });
      }
    },
  });
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    await ensureQuizLogin();
    const res = await favoriteApi.list();
    items.value = res.items || [];
  } catch (e) {
    console.error('[t40]', e);
    items.value = [];
  } finally {
    loading.value = false;
  }
}
onShow(load);
</script>

<style scoped>
.fav-tip { font-size: 22rpx; color: #9A9188; margin: 4rpx 0 20rpx; }
.fav-card {
  background: #fff; border-radius: 24rpx; margin-bottom: 20rpx;
  box-shadow: 0 4rpx 20rpx rgba(90,70,50,.06); overflow: hidden;
}
.fc-main { display: flex; align-items: center; gap: 20rpx; padding: 24rpx 28rpx 12rpx; }
.fc-icon { width: 80rpx; height: 80rpx; flex-shrink: 0; }
.fc-ph {
  display: flex; align-items: center; justify-content: center;
  background: #FFF4EC; border-radius: 20rpx; font-size: 40rpx;
}
.fc-body { flex: 1; min-width: 0; }
.fc-name { font-size: 28rpx; font-weight: 700; color: #3A3531; }
.fc-meta { font-size: 21rpx; color: #B26A38; margin-top: 8rpx; }
.fc-desc {
  font-size: 21rpx; color: #9A9188; margin-top: 8rpx;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.fc-arrow { font-size: 42rpx; color: #B8AFA5; }
.fc-del {
  font-size: 21rpx; color: #B8AFA5; text-align: right;
  padding: 10rpx 28rpx 22rpx;
}
.empty-card { text-align: center; padding: 70rpx 40rpx; }
.empty-ic { font-size: 72rpx; }
.empty-title { font-size: 28rpx; font-weight: 700; color: #3A3531; margin-top: 16rpx; }
.empty-sub { font-size: 22rpx; color: #9A9188; margin-top: 12rpx; line-height: 1.6; }
.empty-btn { margin-top: 36rpx; }
</style>
