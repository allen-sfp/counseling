<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd">
          <view class="hd-back" @tap="onBack">‹</view>
          <view class="hd-title">问题反馈</view>
        </view>

        <view v-if="submitted" class="card done-card">
          <view class="done-ic">✓</view>
          <view class="done-title">已收到你的反馈</view>
          <view class="done-sub">谢谢你花时间告诉我们。我们会在后台查看，有需要时按你留下的方式回复。</view>
          <view class="done-id" v-if="feedbackId">反馈编号 {{ feedbackId }}</view>
          <view class="btn btn-primary done-btn" @tap="onBack">回到我的</view>
        </view>

        <template v-else>
          <view class="fb-intro">
            <view class="fi-title">哪里做得不够好？</view>
            <view class="fi-sub">遇到问题、有建议，或者只是想说一句，都欢迎写下来。</view>
          </view>

          <view class="card">
            <view class="field-label">这次想反馈什么？</view>
            <view class="type-row">
              <view
                class="type-chip"
                v-for="t in TYPES"
                :key="t.value"
                :class="{ sel: type === t.value }"
                @tap="type = t.value"
              >{{ t.label }}</view>
            </view>

            <view class="field-label">
              具体说说
              <text class="counter">{{ content.length }}/500</text>
            </view>
            <textarea
              class="fb-textarea"
              v-model="content"
              maxlength="500"
              placeholder="请描述遇到的问题或你的建议（至少 5 个字）"
              placeholder-style="color:#B8AFA5"
            />

            <view class="field-label">怎么联系你 <text class="optional">（选填）</text></view>
            <input
              class="fb-input"
              v-model="contact"
              maxlength="64"
              placeholder="手机号 / 微信号 / 邮箱，仅用于回复本次反馈"
              placeholder-style="color:#B8AFA5"
            />

            <view
              class="btn btn-primary fb-submit"
              :class="{ disabled: !canSubmit || submitting }"
              @tap="onSubmit"
            >{{ submitting ? '提交中…' : '提交反馈 →' }}</view>

            <view class="privacy-note">反馈内容仅用于本次问题处理 · 请勿填写身份证号、银行卡号等敏感信息</view>
          </view>

          <view class="hotline-note">如需紧急心理帮助，请拨打 12356 全国心理援助热线</view>
        </template>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { feedbackApi, type FeedbackType } from '@/api/feedback';
import { ensureQuizLogin } from '@/utils/quiz-auth';

const TYPES: { value: FeedbackType; label: string }[] = [
  { value: 'problem', label: '遇到问题' },
  { value: 'suggestion', label: '提个建议' },
  { value: 'other', label: '其他想说的' },
];

const type = ref<FeedbackType>('problem');
const content = ref('');
const contact = ref('');
const submitting = ref(false);
const submitted = ref(false);
const feedbackId = ref('');

const canSubmit = computed(
  () => content.value.trim().length >= 5 && content.value.length <= 500 && contact.value.length <= 64,
);

function onBack(): void {
  const pages = getCurrentPages();
  if (pages.length > 1) uni.navigateBack();
  else uni.reLaunch({ url: '/pages/quiz/t11' });
}

async function onSubmit(): Promise<void> {
  if (!canSubmit.value || submitting.value) return;
  submitting.value = true;
  try {
    await ensureQuizLogin();
    const res = await feedbackApi.submit({
      type: type.value,
      content: content.value.trim(),
      contact: contact.value.trim() || undefined,
    });
    feedbackId.value = res.feedbackId;
    submitted.value = true;
    uni.showToast({ title: '已收到，谢谢你的反馈', icon: 'none' });
  } catch (e) {
    console.error('[t39] submit failed', e);
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.fb-intro { padding: 18rpx 8rpx 30rpx; }
.fi-title { font-size: 34rpx; font-weight: 800; color: #3A3531; }
.fi-sub { font-size: 23rpx; color: #8A8178; line-height: 1.6; margin-top: 10rpx; }
.field-label { font-size: 24rpx; font-weight: 700; color: #5C544C; margin: 8rpx 0 16rpx; display: flex; align-items: center; }
.field-label:not(:first-child) { margin-top: 30rpx; }
.optional { font-size: 21rpx; font-weight: 400; color: #A79E94; margin-left: 8rpx; }
.counter { margin-left: auto; font-size: 21rpx; font-weight: 400; color: #A79E94; }

.type-row { display: flex; gap: 14rpx; }
.type-chip {
  flex: 1; text-align: center; padding: 18rpx 6rpx; border-radius: 22rpx;
  background: #F7F2EC; color: #7C7268; font-size: 23rpx; font-weight: 700;
  border: 2rpx solid transparent;
}
.type-chip.sel { background: #FFF4EC; color: #C26F42; border-color: #D98657; }

.fb-textarea {
  width: 100%; min-height: 220rpx; padding: 20rpx 22rpx; border-radius: 20rpx;
  background: #FAF8F5; color: #3A3531; font-size: 25rpx; line-height: 1.6;
}
.fb-input {
  width: 100%; height: 82rpx; padding: 0 22rpx; border-radius: 20rpx;
  background: #FAF8F5; color: #3A3531; font-size: 25rpx;
}
.fb-submit { margin-top: 34rpx; }
.privacy-note { font-size: 20rpx; color: #A79E94; line-height: 1.6; margin-top: 18rpx; text-align: center; }
.hotline-note { font-size: 21rpx; color: #8A8178; text-align: center; margin: 28rpx 0 10rpx; }

.done-card { text-align: center; padding: 48rpx 32rpx; margin-top: 20rpx; }
.done-ic {
  width: 96rpx; height: 96rpx; line-height: 96rpx; margin: 0 auto 24rpx;
  border-radius: 50%; background: #E8F1EC; color: #6E9083; font-size: 46rpx; font-weight: 700;
}
.done-title { font-size: 32rpx; font-weight: 800; color: #3A3531; }
.done-sub { font-size: 23rpx; color: #8A8178; line-height: 1.7; margin-top: 14rpx; }
.done-id { font-size: 20rpx; color: #A79E94; margin-top: 20rpx; }
.done-btn { margin-top: 36rpx; }
</style>
