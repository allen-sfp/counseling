<template>
  <view class="page">
    <!-- 量表库 -->
    <template v-if="stage === 'library'">
      <view class="hero">
        <text class="hero-t">心理测评</text>
        <text class="hero-d">标准量表 · 即时计分 · 高风险自动预警，结果仅你与咨询师可见</text>
      </view>

      <scroll-view class="chips" scroll-x :show-scrollbar="false">
        <view
          v-for="item in CATEGORIES"
          :key="item.value"
          class="chip"
          :class="{ active: category === item.value }"
          @click="category = item.value"
        >
          {{ item.label }}
        </view>
      </scroll-view>

      <view v-if="loading" class="loading">加载中…</view>
      <template v-else>
        <view v-if="!filteredScales.length" class="empty">暂无可测量的量表</view>
        <view v-for="scale in filteredScales" :key="scale.scaleId" class="card scale-card">
          <view class="scale-head">
            <text class="scale-name">{{ scale.name }}</text>
            <text class="scale-price" :class="{ free: !scale.isPaid }">{{ scale.isPaid ? money(scale.priceCent) : '免费' }}</text>
          </view>
          <text class="scale-desc">{{ scale.description || '专业量表，帮助你更好地了解当前状态' }}</text>
          <view class="scale-meta">
            <text>{{ scale.questionCount }} 题</text>
            <text class="dot">·</text>
            <text>约 {{ scale.durationMin }} 分钟</text>
            <text class="dot">·</text>
            <text>{{ categoryText(scale.category) }}</text>
          </view>
          <button class="btn-primary scale-btn" @click="startScale(scale)">开始测评</button>
        </view>
      </template>

      <view v-if="mine.length" class="records">
        <view class="section-head">
          <text class="section-t">最近测评</text>
          <text class="section-more" @click="goReports">全部报告 ›</text>
        </view>
        <view v-for="item in mine.slice(0, 5)" :key="item.assessmentId" class="card record">
          <view class="record-main">
            <text class="record-name">{{ scaleName(item.scaleId) }}</text>
            <text class="record-time">{{ formatTime(item.submittedAt || item.createdAt) }}</text>
          </view>
          <text class="record-status" :class="item.riskFlag">{{ assessmentText(item.status) }}</text>
        </view>
      </view>
    </template>

    <!-- 作答 -->
    <template v-else-if="stage === 'answer'">
      <view class="answer-head">
        <view class="answer-title-row">
          <text class="answer-title">{{ currentScale?.name }}</text>
          <text class="answer-progress-text">{{ answeredCount }}/{{ questions.length }}</text>
        </view>
        <view class="progress">
          <view class="progress-bar" :style="{ width: `${progressPercent}%` }" />
        </view>
        <text class="answer-tip">请根据最近两周的真实感受作答，选项无对错之分</text>
      </view>

      <view v-for="question in questions" :key="question.questionId" class="card question">
        <view class="q-title">
          <text class="q-seq">{{ question.seq }}</text>
          <text class="q-text">{{ question.title }}</text>
          <text v-if="question.required" class="q-required">*</text>
        </view>
        <view class="options">
          <view
            v-for="option in question.options"
            :key="option.value"
            class="option"
            :class="{ checked: isChecked(question, option.value) }"
            @click="choose(question, option.value)"
          >
            <view class="radio" :class="{ on: isChecked(question, option.value) }" />
            <text class="option-label">{{ option.label }}</text>
          </view>
        </view>
      </view>

      <view class="answer-foot">
        <button class="ghost-btn" :loading="savingDraft" @click="saveDraft">保存草稿</button>
        <button class="btn-primary submit-btn" :loading="submitting" @click="submitAssessment">提交并查看报告</button>
      </view>
      <text class="crisis-tip">如你正经历强烈痛苦或有伤害自己的想法，请立即拨打全国心理援助热线 12356</text>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { onLoad, onUnload } from '@dcloudio/uni-app';
import { assessmentApi, type Assessment, type Scale, type ScaleQuestion } from '../../api/business';
import { loadTokens } from '../../api/http';
import { formatTime, money } from '../../utils/format';

const CATEGORIES = [
  { value: 'all', label: '全部' },
  { value: 'emotion', label: '情绪' },
  { value: 'stress', label: '压力' },
  { value: 'relationship', label: '关系' },
  { value: 'career', label: '职业' },
];

const stage = ref<'library' | 'answer'>('library');
const loading = ref(false);
const scales = ref<Scale[]>([]);
const mine = ref<Assessment[]>([]);
const category = ref('all');

const currentScale = ref<Scale | null>(null);
const assessmentId = ref('');
const questions = ref<ScaleQuestion[]>([]);
const answers = reactive<Record<string, string | string[]>>({});
const startedAt = ref(Date.now());
const savingDraft = ref(false);
const submitting = ref(false);
const pendingToken = ref('');
const pendingScaleId = ref('');

const filteredScales = computed(() =>
  category.value === 'all' ? scales.value : scales.value.filter((item) => item.category === category.value),
);
const hasAnswer = (value: string | string[] | undefined): boolean =>
  Array.isArray(value) ? value.length > 0 : value !== undefined && value !== '';
const answeredCount = computed(
  () => questions.value.filter((question) => hasAnswer(answers[question.questionId])).length,
);
const progressPercent = computed(() =>
  questions.value.length ? Math.round((answeredCount.value / questions.value.length) * 100) : 0,
);

const categoryText = (value: string) =>
  ({ emotion: '情绪', stress: '压力', relationship: '关系', career: '职业' })[value] ?? (value || '综合');
const scaleName = (scaleId: string) => scales.value.find((item) => item.scaleId === scaleId)?.name ?? '量表测评';
const assessmentText = (status: string) =>
  ({ draft: '草稿', submitted: '已提交', scored: '已完成', interrupted: '已中断' })[status] ?? status;

function requireLogin(): boolean {
  if (loadTokens()) return true;
  if (pendingToken.value) {
    uni.setStorageSync('seeksoul.assessment.token', pendingToken.value);
  }
  if (pendingScaleId.value) {
    // 登录返回后直达指定量表（C4 首页「去测试」）
    uni.setStorageSync('seeksoul.assessment.scaleId', pendingScaleId.value);
  }
  uni.navigateTo({ url: `/pages/login/login?redirect=${encodeURIComponent('/pages/assessment/index')}` });
  return false;
}

async function loadLibrary() {
  loading.value = true;
  try {
    const [page, records] = await Promise.all([
      assessmentApi.scales(),
      loadTokens() ? assessmentApi.mine() : Promise.resolve([] as Assessment[]),
    ]);
    scales.value = page.items;
    mine.value = records;
  } catch {
    // 请求层已提示
  } finally {
    loading.value = false;
  }
}

async function startScale(scale: Scale) {
  if (!requireLogin()) return;
  try {
    const assessment = await assessmentApi.start(scale.scaleId);
    const detail = await assessmentApi.scaleDetail(scale.scaleId);
    bindingAnswers(assessment);
    currentScale.value = detail.scale;
    questions.value = detail.questions;
    assessmentId.value = assessment.assessmentId;
    stage.value = 'answer';
    uni.pageScrollTo({ scrollTop: 0, duration: 0 });
  } catch {
    // 请求层已提示
  }
}

function bindingAnswers(assessment: Assessment) {
  Object.keys(answers).forEach((key) => delete answers[key]);
  const saved = (assessment as Assessment & { answers?: Record<string, string | string[]> | null }).answers ?? {};
  Object.entries(saved).forEach(([key, value]) => {
    answers[key] = value;
  });
  startedAt.value = assessment.submittedAt ? Date.now() : new Date(assessment.createdAt).getTime();
}

function isChecked(question: ScaleQuestion, value: string): boolean {
  const current = answers[question.questionId];
  return Array.isArray(current) ? current.includes(value) : current === value;
}

function choose(question: ScaleQuestion, value: string) {
  if (question.type === 'multi') {
    const current = answers[question.questionId];
    const list = Array.isArray(current) ? [...current] : [];
    const index = list.indexOf(value);
    if (index >= 0) list.splice(index, 1);
    else list.push(value);
    answers[question.questionId] = list;
  } else {
    answers[question.questionId] = value;
  }
}

function durationSec(): number {
  return Math.max(1, Math.round((Date.now() - startedAt.value) / 1000));
}

async function saveDraft() {
  if (!assessmentId.value) return;
  savingDraft.value = true;
  try {
    await assessmentApi.saveDraft(assessmentId.value, { ...answers }, durationSec());
    uni.showToast({ title: '草稿已保存（7 天内有效）', icon: 'none' });
  } catch {
    // 请求层已提示
  } finally {
    savingDraft.value = false;
  }
}

async function submitAssessment() {
  if (!assessmentId.value) return;
  const missing = questions.value.find(
    (question) => question.required && !hasAnswer(answers[question.questionId]),
  );
  if (missing) {
    uni.showToast({ title: `第 ${missing.seq} 题还未作答`, icon: 'none' });
    return;
  }
  submitting.value = true;
  try {
    const result = await assessmentApi.submit(assessmentId.value, { ...answers }, durationSec());
    if (result.interrupted) {
      await new Promise<void>((resolve) => {
        uni.showModal({
          title: '需要优先关注你的安全',
          content:
            '你的回答中出现了需要立即关注的内容。请尽快联系专业援助：全国心理援助热线 12356，或拨打 110 / 120。你并不孤单，咨询师与平台会尽快跟进。',
          showCancel: false,
          confirmText: '查看报告',
          success: () => resolve(),
          fail: () => resolve(),
        });
      });
    } else {
      uni.showToast({ title: '测评完成，已生成报告', icon: 'none' });
    }
    const reportId = result.reportId;
    if (reportId) {
      uni.redirectTo({ url: `/pages/report/detail?reportId=${reportId}` });
    } else {
      stage.value = 'library';
      await loadLibrary();
    }
  } catch {
    // 请求层已提示
  } finally {
    submitting.value = false;
  }
}

function goReports() {
  if (!requireLogin()) return;
  uni.navigateTo({ url: '/pages/report/index' });
}

async function openToken(token: string) {
  pendingToken.value = token;
  if (!requireLogin()) {
    pendingToken.value = '';
    return;
  }
  try {
    uni.showLoading({ title: '打开测评链接' });
    const assignment = await assessmentApi.openAssignment(token);
    const assessment = await assessmentApi.start(assignment.scaleId);
    const detail = await assessmentApi.scaleDetail(assignment.scaleId);
    bindingAnswers(assessment);
    currentScale.value = detail.scale;
    questions.value = detail.questions;
    assessmentId.value = assessment.assessmentId;
    stage.value = 'answer';
    uni.showToast({ title: `咨询师为你发放了「${assignment.scaleName}」`, icon: 'none' });
  } catch {
    // 请求层已提示
  } finally {
    uni.hideLoading();
  }
}

async function openScaleById(scaleId: string) {
  pendingScaleId.value = scaleId;
  await loadLibrary();
  const target = scales.value.find((item) => item.scaleId === scaleId);
  if (!target) {
    pendingScaleId.value = '';
    uni.showToast({ title: '量表不存在或已下架', icon: 'none' });
    return;
  }
  await startScale(target);
  if (stage.value === 'answer') pendingScaleId.value = '';
}

onLoad((options) => {
  const token = options?.token;
  if (token) {
    void openToken(decodeURIComponent(token));
    return;
  }
  const pending = uni.getStorageSync('seeksoul.assessment.token') as string;
  if (pending) {
    uni.removeStorageSync('seeksoul.assessment.token');
    void openToken(pending);
    return;
  }
  const scaleId = options?.scaleId ? decodeURIComponent(options.scaleId) : '';
  if (scaleId) {
    void openScaleById(scaleId);
    return;
  }
  const pendingScale = uni.getStorageSync('seeksoul.assessment.scaleId') as string;
  if (pendingScale) {
    uni.removeStorageSync('seeksoul.assessment.scaleId');
    void openScaleById(pendingScale);
    return;
  }
  void loadLibrary();
});

onUnload(() => {
  if (stage.value === 'answer' && assessmentId.value && answeredCount.value > 0) {
    void assessmentApi.saveDraft(assessmentId.value, { ...answers }, durationSec()).catch(() => undefined);
  }
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 40rpx 40rpx 80rpx;
}

.hero {
  padding: 36rpx;
  border-radius: 32rpx;
  background: linear-gradient(135deg, #2f9e85, #6fdcc2);
  color: #fff;
  box-shadow: 0 18rpx 40rpx rgba(47, 158, 133, 0.28);
}

.hero-t {
  display: block;
  font-size: 40rpx;
  font-weight: 700;
}

.hero-d {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  opacity: 0.92;
}

.chips {
  margin-top: 28rpx;
  white-space: nowrap;
}

.chip {
  display: inline-block;
  padding: 10rpx 30rpx;
  margin-right: 16rpx;
  border-radius: 30rpx;
  background: #fff;
  color: #7c8783;
  font-size: 24rpx;
}

.chip.active {
  background: #e8f8f3;
  color: #2fb99b;
  font-weight: 600;
}

.loading,
.empty {
  padding: 60rpx 0;
  text-align: center;
  font-size: 24rpx;
  color: #98a19d;
}

.scale-card {
  margin-top: 24rpx;
}

.scale-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.scale-name {
  font-size: 32rpx;
  font-weight: 700;
}

.scale-price {
  font-size: 26rpx;
  color: #2fb99b;
  font-weight: 700;
}

.scale-price.free {
  color: #2f9e85;
}

.scale-desc {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  color: #7c8783;
  line-height: 1.6;
}

.scale-meta {
  margin-top: 14rpx;
  font-size: 22rpx;
  color: #98a19d;
}

.dot {
  margin: 0 8rpx;
}

.scale-btn {
  margin-top: 22rpx;
  height: 80rpx;
  line-height: 80rpx;
  font-size: 28rpx;
}

.records {
  margin-top: 40rpx;
}

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 16rpx;
}

.section-t {
  font-size: 30rpx;
  font-weight: 700;
}

.section-more {
  font-size: 24rpx;
  color: #98a19d;
}

.record {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22rpx 28rpx;
}

.record-main {
  flex: 1;
}

.record-name {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
}

.record-time {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: #98a19d;
}

.record-status {
  font-size: 22rpx;
  color: #2f9e85;
  background: #e8f8f3;
  padding: 6rpx 14rpx;
  border-radius: 8rpx;
}

.record-status.high {
  color: #c15749;
  background: #fbeae7;
}

.answer-head {
  padding: 8rpx 4rpx 20rpx;
}

.answer-title-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.answer-title {
  font-size: 34rpx;
  font-weight: 700;
}

.answer-progress-text {
  font-size: 24rpx;
  color: #2f9e85;
  font-weight: 600;
}

.progress {
  margin-top: 16rpx;
  height: 12rpx;
  background: #eef1f0;
  border-radius: 10rpx;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #48d6b6, #2fb99b);
  border-radius: 10rpx;
  transition: width 0.25s;
}

.answer-tip {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  color: #98a19d;
}

.question {
  margin-top: 20rpx;
}

.q-title {
  display: flex;
  align-items: flex-start;
}

.q-seq {
  flex: 0 0 44rpx;
  height: 44rpx;
  border-radius: 50%;
  background: #e8f8f3;
  color: #2fb99b;
  font-size: 22rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 14rpx;
  margin-top: 2rpx;
}

.q-text {
  flex: 1;
  font-size: 28rpx;
  line-height: 1.6;
}

.q-required {
  color: #c15749;
  margin-left: 6rpx;
}

.options {
  margin-top: 18rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.option {
  display: flex;
  align-items: center;
  padding: 18rpx 20rpx;
  border-radius: 16rpx;
  border: 1rpx solid #eef1f0;
  background: #fbfcfc;
}

.option.checked {
  border-color: #48d6b6;
  background: #f0fbf7;
}

.radio {
  width: 30rpx;
  height: 30rpx;
  border-radius: 50%;
  border: 2rpx solid #d5ded9;
  margin-right: 16rpx;
  flex: 0 0 30rpx;
}

.radio.on {
  border-color: #48d6b6;
  background: radial-gradient(circle, #48d6b6 45%, transparent 46%);
}

.option-label {
  font-size: 26rpx;
  color: #22302c;
}

.answer-foot {
  margin-top: 32rpx;
  display: flex;
  gap: 20rpx;
}

.ghost-btn {
  flex: 0 0 220rpx;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 22rpx;
  background: #fff;
  color: #7c8783;
  font-size: 28rpx;
}

.ghost-btn::after {
  border: none;
}

.submit-btn {
  flex: 1;
  height: 88rpx;
  line-height: 88rpx;
  font-size: 28rpx;
}

.crisis-tip {
  display: block;
  margin-top: 24rpx;
  text-align: center;
  font-size: 22rpx;
  color: #98a19d;
}
</style>
