<template>
  <view class="page">
    <!-- 未登录 -->
    <view v-if="!loggedIn" class="login-box">
      <text class="login-t">登录后查看你的学习班级</text>
      <text class="login-d">课程进度、直播与资料会与你的账号同步</text>
      <button class="btn-primary login-btn" @click="goLogin">去登录</button>
    </view>

    <template v-else>
      <!-- 班级选择 + 扫码 -->
      <view class="topbar">
        <view class="class-picker" @click="openClassPicker">
          <text class="class-name">{{ activeClass?.title || '暂无班级' }}</text>
          <view class="caret" />
          <view class="course-badge">课</view>
        </view>
        <view class="scan" @click="handleScan">
          <view class="scan-glyph" />
        </view>
      </view>

      <!-- 班级有效期 -->
      <view v-if="activeClass" class="validity">
        <text class="validity-t">{{ validityText }}</text>
      </view>

      <!-- 四个学习入口 -->
      <view class="entries">
        <view
          v-for="entry in ENTRIES"
          :key="entry.key"
          class="entry"
          @click="switchEntry(entry.key)"
        >
          <view class="entry-ico" :class="{ on: entryKey === entry.key }">
            <text class="entry-glyph" :class="{ on: entryKey === entry.key }">{{ entry.glyph }}</text>
            <view v-if="entry.key === 'library'" class="entry-dot" />
          </view>
          <text class="entry-label" :class="{ on: entryKey === entry.key }">{{ entry.label }}</text>
          <view v-if="entryKey === entry.key" class="entry-line" />
        </view>
      </view>

      <!-- 内容 -->
      <view class="content">
        <view v-if="loading" class="tip">加载中…</view>

        <template v-else-if="entryKey === 'video'">
          <EmptyState
            v-if="!videos.length"
            text="这里空空的哦"
            hint="班级还没有视频内容，去资料区看看吧"
          />
          <view
            v-for="item in videos"
            :key="item.contentId"
            class="video-row"
            @click="openContent(item)"
          >
            <view class="video-cover">
              <view class="play" />
            </view>
            <view class="video-main">
              <text class="video-t">{{ item.title }}</text>
              <text class="video-meta">
                {{ formatDuration(item.durationSec) }} ·
                {{ item.progress?.percent ? `${item.progress.percent}% 已学习` : '未开始' }}
              </text>
            </view>
            <text class="video-go">去学习</text>
          </view>
        </template>

        <template v-else-if="entryKey === 'docs'">
          <EmptyState
            v-if="!docs.length"
            text="这里空空的哦"
            hint="暂时还没有学习资料"
          />
          <view
            v-for="item in docs"
            :key="item.contentId"
            class="doc-row"
            @click="openContent(item)"
          >
            <view class="doc-type" :class="item.type">{{ typeText(item.type) }}</view>
            <view class="doc-main">
              <text class="doc-t">{{ item.title }}</text>
              <text class="doc-meta">
                {{ item.durationSec ? formatDuration(item.durationSec) : '图文' }} ·
                {{ item.progress?.completedAt ? '已完成' : `${item.progress?.percent ?? 0}%` }}
              </text>
            </view>
            <text class="doc-go">›</text>
          </view>
        </template>

        <EmptyState
          v-else-if="entryKey === 'live'"
          text="这里空空的哦"
          hint="直播课暂未安排，敬请期待"
        />
        <EmptyState v-else text="这里空空的哦" hint="题库正在准备中，敬请期待" />
      </view>

      <!-- 可关闭悬浮营销位（C5-03） -->
      <view v-if="!floatClosed" class="float-ad" @click="goShop">
        <view class="float-close" @click.stop="closeFloat">×</view>
        <text class="float-tag">冥想练习搭子</text>
        <text class="float-word">香</text>
        <view class="float-btn">冥想专用香 ›</view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import EmptyState from '../../components/EmptyState.vue';
import {
  learningApi,
  type ClassDetail,
  type ContentSummary,
  type LearningClass,
} from '../../api/business';
import { loadTokens } from '../../api/http';
import { formatDuration } from '../../utils/format';
import { floatClosed } from '../../utils/float';
import { track } from '../../utils/track';

type EntryKey = 'video' | 'live' | 'library' | 'docs';

const ENTRIES: { key: EntryKey; label: string; glyph: string }[] = [
  { key: 'video', label: '视频', glyph: '视' },
  { key: 'live', label: '直播', glyph: '播' },
  { key: 'library', label: '题库', glyph: '题' },
  { key: 'docs', label: '资料', glyph: '资' },
];

const TYPE_TEXT: Record<string, string> = { article: '图文', audio: '音频', video: '视频' };

const loggedIn = ref(false);
const loading = ref(false);
const classes = ref<LearningClass[]>([]);
const activeClass = ref<LearningClass | null>(null);
const detail = ref<ClassDetail | null>(null);
const entryKey = ref<EntryKey>('video');

const contents = computed(() => detail.value?.contents ?? []);
const videos = computed(() => contents.value.filter((item) => item.type === 'video'));
const docs = computed(() => contents.value.filter((item) => item.type !== 'video'));

const validityText = computed(() => {
  const endAt = activeClass.value?.endAt;
  if (!endAt) return '班级有效期内可随时学习';
  const remain = new Date(endAt).getTime() - Date.now();
  if (remain <= 0) return '班级已到期，可联系咨询师续期';
  return `班级有效期剩余 ${Math.ceil(remain / 86_400_000)} 天`;
});

const typeText = (value: string) => TYPE_TEXT[value] ?? value;

async function loadClasses() {
  loading.value = true;
  try {
    classes.value = await learningApi.classes();
    const current =
      classes.value.find((item) => item.classId === activeClass.value?.classId) ??
      classes.value[0] ??
      null;
    activeClass.value = current;
    detail.value = current ? await learningApi.classDetail(current.classId) : null;
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

function openClassPicker() {
  if (classes.value.length <= 1) {
    uni.showToast({ title: '暂无可切换的班级', icon: 'none' });
    return;
  }
  uni.showActionSheet({
    itemList: classes.value.map((item) => item.title),
    success: (res) => {
      const target = classes.value[res.tapIndex];
      if (!target || target.classId === activeClass.value?.classId) return;
      activeClass.value = target;
      void loadDetail();
    },
  });
}

async function loadDetail() {
  if (!activeClass.value) {
    detail.value = null;
    return;
  }
  loading.value = true;
  try {
    detail.value = await learningApi.classDetail(activeClass.value.classId);
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

function switchEntry(key: EntryKey) {
  entryKey.value = key;
}

function openContent(item: ContentSummary) {
  uni.navigateTo({ url: `/pages/learning/content?contentId=${item.contentId}` });
}

function goLogin() {
  uni.navigateTo({
    url: `/pages/login/login?redirect=${encodeURIComponent('/pages/learning/index')}`,
  });
}

function handleScan() {
  // #ifdef MP-WEIXIN
  uni.scanCode({
    success: (res) => {
      uni.showToast({ title: `已识别：${(res.result || '').slice(0, 18)}`, icon: 'none' });
    },
  });
  // #endif
  // #ifdef H5
  uni.showToast({ title: '请在微信小程序内使用扫码', icon: 'none' });
  // #endif
}

function goShop() {
  uni.navigateTo({ url: '/pages/shop/index' });
}

function closeFloat() {
  floatClosed.value = true;
  track('float_marketing_close', { page: 'learning' }, 'learning');
}

onShow(() => {
  loggedIn.value = !!loadTokens();
  if (!loggedIn.value) return;
  void loadClasses();
  track('page_view', {}, 'learning');
});
</script>

<style scoped>
.page {
  position: relative;
  min-height: 100vh;
  padding: 0 28rpx 60rpx;
  background: #fff;
}

/* ---- 未登录 ---- */
.login-box {
  margin-top: 200rpx;
  padding: 60rpx 40rpx;
  text-align: center;
}

.login-t {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
}

.login-d {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #9aa5a1;
}

.login-btn {
  margin-top: 36rpx;
  height: 84rpx;
  line-height: 84rpx;
  font-size: 28rpx;
}

/* ---- 顶部 ---- */
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: calc(var(--status-bar-height) + 24rpx) 0 8rpx;
}

/* #ifdef MP-WEIXIN */
/* 微信小程序右上角胶囊避让 */
.topbar {
  padding-top: calc(var(--status-bar-height) + 100rpx);
}
/* #endif */

.class-picker {
  display: flex;
  align-items: center;
  gap: 10rpx;
  min-width: 0;
}

.class-name {
  max-width: 480rpx;
  font-size: 34rpx;
  font-weight: 700;
  color: #1d2b27;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.caret {
  width: 0;
  height: 0;
  border-left: 10rpx solid transparent;
  border-right: 10rpx solid transparent;
  border-top: 12rpx solid #3a4742;
}

.course-badge {
  width: 34rpx;
  height: 40rpx;
  margin-left: 4rpx;
  border-radius: 6rpx;
  background: #3ec7a6;
  color: #fff;
  font-size: 20rpx;
  line-height: 40rpx;
  text-align: center;
}

.scan {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: #e5f8f1;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 64rpx;
}

.scan-glyph {
  position: relative;
  width: 28rpx;
  height: 28rpx;
  border: 4rpx solid #2fbfa2;
  border-radius: 6rpx;
}

.scan-glyph::after {
  content: '';
  position: absolute;
  left: -6rpx;
  right: -6rpx;
  top: 8rpx;
  height: 4rpx;
  background: #2fbfa2;
}

/* ---- 有效期 ---- */
.validity {
  display: flex;
  justify-content: center;
  margin-top: 12rpx;
}

.validity-t {
  padding: 8rpx 28rpx;
  border-radius: 30rpx;
  background: #f2f4f3;
  font-size: 22rpx;
  color: #8a9490;
}

/* ---- 四入口 ---- */
.entries {
  display: flex;
  justify-content: space-between;
  margin-top: 36rpx;
  padding: 0 12rpx;
}

.entry {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 140rpx;
  padding-bottom: 18rpx;
}

.entry-ico {
  position: relative;
  width: 108rpx;
  height: 108rpx;
  border-radius: 50%;
  border: 2rpx solid #e6e9e8;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
}

.entry-ico.on {
  border: 4rpx solid #f2c94c;
  box-shadow: 0 6rpx 18rpx rgba(242, 201, 76, 0.25);
}

.entry-glyph {
  font-size: 38rpx;
  color: #6d7873;
}

.entry-glyph.on {
  color: #1d2b27;
  font-weight: 700;
}

.entry-dot {
  position: absolute;
  right: 6rpx;
  top: 4rpx;
  width: 18rpx;
  height: 18rpx;
  border-radius: 50%;
  background: #f2994a;
  border: 3rpx solid #fff;
}

.entry-label {
  margin-top: 16rpx;
  font-size: 26rpx;
  color: #6d7873;
}

.entry-label.on {
  font-size: 28rpx;
  font-weight: 700;
  color: #1d2b27;
}

.entry-line {
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 40rpx;
  height: 6rpx;
  border-radius: 3rpx;
  background: #f2994a;
}

/* ---- 内容 ---- */
.content {
  margin-top: 16rpx;
  padding-bottom: 40rpx;
}

.tip {
  padding: 60rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #9aa5a1;
}

.video-row {
  display: flex;
  align-items: center;
  gap: 22rpx;
  padding: 22rpx 0;
  border-bottom: 1rpx solid #f1f3f2;
}

.video-cover {
  position: relative;
  width: 190rpx;
  height: 112rpx;
  flex: 0 0 190rpx;
  border-radius: 12rpx;
  background: linear-gradient(140deg, #d9f5ec, #b9ecdd);
  display: flex;
  align-items: center;
  justify-content: center;
}

.play {
  width: 0;
  height: 0;
  border-top: 18rpx solid transparent;
  border-bottom: 18rpx solid transparent;
  border-left: 28rpx solid #fff;
  margin-left: 6rpx;
}

.video-main {
  flex: 1;
  min-width: 0;
}

.video-t {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: #22302c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.video-meta {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: #9aa5a1;
}

.video-go {
  flex: 0 0 auto;
  font-size: 24rpx;
  color: #2aa88c;
}

.doc-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 0;
  border-bottom: 1rpx solid #f1f3f2;
}

.doc-type {
  width: 88rpx;
  height: 88rpx;
  flex: 0 0 88rpx;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  color: #2aa88c;
  background: #e5f8f1;
}

.doc-type.audio {
  color: #e8703a;
  background: #fdf0e8;
}

.doc-main {
  flex: 1;
  min-width: 0;
}

.doc-t {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: #22302c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doc-meta {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #9aa5a1;
}

.doc-go {
  flex: 0 0 auto;
  color: #b8c0bc;
  font-size: 32rpx;
}

/* ---- 悬浮营销位 ---- */
.float-ad {
  position: fixed;
  right: 24rpx;
  bottom: 180rpx;
  z-index: 20;
  width: 190rpx;
  padding: 44rpx 18rpx 16rpx;
  border-radius: 60rpx 60rpx 32rpx 32rpx;
  background: linear-gradient(160deg, #7be08f, #46c46a);
  box-shadow: 0 16rpx 32rpx rgba(70, 196, 106, 0.35);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.float-close {
  position: absolute;
  right: 6rpx;
  top: 4rpx;
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  color: #4a9e5e;
  font-size: 30rpx;
  line-height: 36rpx;
  text-align: center;
}

.float-tag {
  font-size: 18rpx;
  color: #fff;
  background: rgba(20, 120, 52, 0.45);
  padding: 3rpx 12rpx;
  border-radius: 16rpx;
}

.float-word {
  margin-top: 6rpx;
  font-size: 68rpx;
  font-weight: 700;
  color: #fff;
  text-shadow: 0 4rpx 10rpx rgba(24, 110, 50, 0.35);
  line-height: 1.2;
}

.float-btn {
  margin-top: 4rpx;
  padding: 6rpx 16rpx;
  border-radius: 24rpx;
  background: linear-gradient(135deg, #ffd166, #f7b733);
  color: #7a4a00;
  font-size: 19rpx;
  font-weight: 600;
}
</style>
