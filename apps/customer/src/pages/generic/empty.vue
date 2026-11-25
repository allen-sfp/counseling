<template>
  <view class="page">
    <EmptyState :hint="hint" />
    <view class="actions">
      <button class="btn-primary back-btn" @click="goBack">返回</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import EmptyState from '../../components/EmptyState.vue';

const hint = ref('');

onLoad((options) => {
  const title = options?.title ? decodeURIComponent(options.title as string) : '';
  hint.value = options?.hint ? decodeURIComponent(options.hint as string) : '';
  if (title) uni.setNavigationBarTitle({ title });
});

function goBack() {
  uni.navigateBack({
    delta: 1,
    fail: () => uni.switchTab({ url: '/pages/mine/mine' }),
  });
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #fff;
  padding-top: 60rpx;
}

.actions {
  display: flex;
  justify-content: center;
  margin-top: 20rpx;
}

.back-btn {
  width: 280rpx;
  height: 84rpx;
  line-height: 84rpx;
  font-size: 28rpx;
}
</style>
