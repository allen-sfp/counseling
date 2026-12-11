<template>
  <view class="quiz-page fullreport">
    <!-- v1.2：顶栏对齐结果页风格 -->
    <view class="res-nav">
      <view class="nav-circle" @click="goBack"><text class="nav-arrow">‹</text></view>
      <text class="nav-title">完整报告</text>
      <text class="nav-home" @click="goHome">首页</text>
    </view>

    <view v-if="loading" class="loading">
      <view class="loading-dot" />
      <text class="loading-tx">正在生成报告…</text>
    </view>

    <template v-else-if="report">
      <!-- ========== 封面：对齐结果页深色品牌风 ========== -->
      <view class="cover">
        <view class="cover-glow g1" />
        <view class="cover-glow g2" />
        <view class="cover-head">
          <image class="cover-logo" :src="BRAND_LOGO" mode="aspectFit" />
          <view class="cover-brand">
            <text class="cb-name">拾光心理</text>
            <text class="cb-en">SEEKSOUL</text>
          </view>
          <text class="cover-kind">完整报告</text>
        </view>
        <view class="cover-rule" />
        <text class="cover-quiz">{{ name }}</text>
        <view class="cover-level">
          <view class="cl-badge"><text class="cl-label">{{ report.level || '测评完成' }}</text></view>
          <text class="cl-cap">本次测评结果</text>
        </view>
        <text class="cover-slogan">看见自己，是改变的开始</text>
      </view>

      <!-- ========== 结构化三段式解读 ========== -->
      <view v-if="scaleRead" class="sec">
        <view class="sec-hd"><view class="sec-bar" /><text class="sec-title">测评结论</text></view>
        <view class="rd-block">
          <view class="rd-kicker"><text class="rd-ico">◎</text><text>这个结果说明什么</text></view>
          <text class="sec-lead">{{ scaleRead.situation }}</text>
        </view>
        <view v-if="scaleRead.advice?.length" class="rd-block">
          <view class="rd-kicker"><text class="rd-ico">✦</text><text>现在可以试试</text></view>
          <view v-for="(a, i) in scaleRead.advice" :key="'a' + i" class="li">
            <view class="li-dot" />
            <text class="li-tx">{{ a }}</text>
          </view>
        </view>
        <view v-if="scaleRead.support" class="rd-support">
          <text class="rs-ico">＋</text>
          <text class="rs-tx">{{ scaleRead.support }}</text>
        </view>
      </view>

      <!-- 兜底：解读库无此等级时显示原始单句结论 -->
      <view v-else-if="report.suggestion" class="sec">
        <view class="sec-hd"><view class="sec-bar" /><text class="sec-title">结果说明</text></view>
        <text class="sec-lead">{{ report.suggestion }}</text>
      </view>

      <!-- ========== 维度分析（相对高低，不主打分数） ========== -->
      <view v-if="dimensions.length" class="sec">
        <view class="sec-hd"><view class="sec-bar" /><text class="sec-title">维度分析</text></view>
        <view v-for="d in dimensions" :key="d.key" class="dim">
          <view class="dim-top">
            <text class="dim-label">{{ d.label }}</text>
            <text class="dim-level">{{ dimWord(d) }}</text>
          </view>
          <view class="dim-track">
            <view class="dim-fill" :style="{ width: dimPercent(d) + '%' }" />
          </view>
        </view>
        <text class="sec-note">条形仅示意各维度相对高低，是自我觉察的参考，不代表能力或健康程度的评分。</text>
      </view>

      <!-- ========== 分数参考（折叠弱化，v1.2） ========== -->
      <view v-if="report.total !== null" class="sec score-ref">
        <view class="sr-row" @click="scoreOpen = !scoreOpen">
          <text class="sr-label">原始分数参考</text>
          <text class="sr-toggle">{{ scoreOpen ? '收起' : '展开' }} ›</text>
        </view>
        <view v-if="scoreOpen" class="sr-detail">
          <text class="sec-lead">{{ report.total }} / {{ report.totalMax }}（各题得分累加，仅供专业对照，不必据此给自己下结论）</text>
        </view>
      </view>

      <!-- ========== 咨询转化钩子（二级入口） ========== -->
      <view class="sec consult-card">
        <view class="q-row">
          <view class="consult-ico">💬</view>
          <view style="flex:1">
            <text class="consult-t">需要更专业的一对一帮助？</text>
            <text class="consult-s">持证咨询师可提供深入访谈与持续陪伴</text>
          </view>
        </view>
        <button class="act-ghost" style="margin-top:20rpx" @click="goCounselors">了解专业咨询</button>
      </view>

      <!-- ========== 分享 / 复测 ========== -->
      <view class="sec act">
        <button class="act-primary" open-type="share">分享给好友</button>
        <view class="act-row">
          <button class="act-ghost" @click="goPoster">生成海报</button>
          <button class="act-ghost" @click="goBack">返回</button>
        </view>
      </view>

      <text class="foot">{{ report.disclaimer || '本报告为自我觉察工具，不作医学诊断，不能替代专业评估。' }}</text>
    </template>

    <view v-else class="loading"><text class="loading-tx">报告不可用或未解锁</text></view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShareAppMessage } from '@dcloudio/uni-app';
import { quizApi, type ReportDetail, type ScaleLevelReading } from '../../api/quiz';
import { BRAND_LOGO } from '../../utils/brand-logo';
import { safeDecodeParam } from '../../utils/param-decode';
import { go, goHome } from '../../utils/quiz-nav';

const reportId = ref('');
const name = ref('心理测评');
const report = ref<ReportDetail | null>(null);
const loading = ref(true);
const scoreOpen = ref(false);
const dimensions = computed(() => report.value?.dimensions || []);
/** v1.2：结构化三段式解读 */
const scaleRead = computed<ScaleLevelReading | null>(() => report.value?.scaleReading ?? null);

function dimPercent(d: { score: number; max?: number }): number {
  const max = d.max || 10;
  return Math.max(0, Math.min(100, Math.round((d.score / max) * 100)));
}
function dimWord(d: { score: number; max?: number }): string {
  const p = dimPercent(d);
  if (p <= 33) return '偏低';
  if (p <= 66) return '适中';
  return '偏高';
}

function goBack() {
  const pages = getCurrentPages();
  if (pages.length > 1) uni.navigateBack();
  else goHome();
}
function goCounselors() {
  // 旧链路 /pages/counselor/detail 必须带 counselorId，缺参时会白屏；
  // 「了解专业咨询」是引导浏览咨询师列表，统一走现行 T12。
  go('T12');
}
function goPoster() {
  if (!reportId.value) return;
  uni.navigateTo({ url: `/pages/quiz/t08?reportId=${reportId.value}&name=${encodeURIComponent(name.value)}` });
}

onLoad(async (options) => {
  reportId.value = options?.reportId || '';
  // v1.2 乱码修复：上游 encodeURIComponent(name)，这里必须容错解码（结果页用了，本页之前漏了）
  name.value = safeDecodeParam(options?.name) || '心理测评';
  try {
    const r = await quizApi.report(reportId.value);
    report.value = r.unlocked ? r : null;
  } catch { report.value = null; } finally { loading.value = false; }
});

/** 分享落地页只带 reportId，标题用已解码的中文，彻底避开 % 编码串乱码 */
onShareAppMessage(() => {
  const title = report.value?.level
    ? `${name.value} · ${report.value.level}`
    : `${name.value} · 我的测评报告`;
  return {
    title,
    path: reportId.value ? `/pages/quiz/result?reportId=${reportId.value}` : '/pages/quiz/t01',
  };
});
</script>

<style scoped>
.fullreport { padding: 0 28rpx 56rpx; }

/* ---------- 顶栏 ---------- */
.res-nav { display: flex; align-items: center; height: 96rpx; }
.nav-circle {
  width: 64rpx; height: 64rpx; border-radius: 50%;
  background: #fff; display: flex; align-items: center; justify-content: center;
  box-shadow: 0 4rpx 16rpx rgba(90, 70, 50, .08);
}
.nav-arrow { font-size: 44rpx; color: #6b625b; line-height: 1; margin-top: -6rpx; }
.nav-title { font-size: 26rpx; color: #8c8378; margin-left: 20rpx; }
.nav-home { font-size: 24rpx; color: #c26f42; margin-left: auto; }

/* ---------- 封面：对齐结果页 ---------- */
.cover {
  position: relative; overflow: hidden; border-radius: 40rpx;
  padding: 40rpx 36rpx 28rpx;
  background: linear-gradient(158deg, #cf8357 0%, #b3603b 56%, #96502f 100%);
  box-shadow: 0 20rpx 48rpx rgba(150, 80, 47, .26);
}
.cover-glow { position: absolute; border-radius: 50%; }
.cover-glow.g1 { width: 420rpx; height: 420rpx; right: -150rpx; top: -190rpx; background: rgba(255, 255, 255, .09); }
.cover-glow.g2 { width: 300rpx; height: 300rpx; left: -120rpx; bottom: -140rpx; background: rgba(255, 255, 255, .06); }
.cover-head { display: flex; align-items: center; }
.cover-logo { width: 52rpx; height: 52rpx; border-radius: 14rpx; background: #fff; padding: 4rpx; flex: 0 0 52rpx; }
.cover-brand { margin-left: 16rpx; }
.cb-name { display: block; font-size: 24rpx; font-weight: 700; color: #fff; letter-spacing: 1rpx; line-height: 1.2; }
.cb-en { display: block; font-size: 16rpx; color: rgba(255, 255, 255, .55); letter-spacing: 3rpx; margin-top: 2rpx; }
.cover-kind {
  margin-left: auto; font-size: 20rpx; color: #fff;
  background: rgba(255, 255, 255, .16); padding: 8rpx 18rpx; border-radius: 28rpx;
}
.cover-rule { height: 1rpx; background: rgba(255, 255, 255, .18); margin: 26rpx 0 28rpx; }
.cover-quiz {
  display: block; font-size: 23rpx; color: rgba(255, 255, 255, .68);
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
}
.cover-level { margin-top: 30rpx; }
.cl-badge {
  display: inline-flex; align-items: center;
  background: rgba(255, 255, 255, .18); border: 2rpx solid rgba(255, 255, 255, .35);
  border-radius: 20rpx; padding: 14rpx 34rpx;
}
.cl-label { font-size: 40rpx; font-weight: 800; color: #fff; line-height: 1.2; }
.cl-cap { display: block; font-size: 21rpx; color: rgba(255, 255, 255, .62); letter-spacing: 2rpx; margin-top: 14rpx; }
.cover-slogan { display: block; margin-top: 24rpx; font-size: 20rpx; color: rgba(255, 255, 255, .5); letter-spacing: 5rpx; }

/* ---------- 内容卡 ---------- */
.sec {
  background: #fff; border-radius: 32rpx; padding: 34rpx 30rpx;
  margin-top: 24rpx; box-shadow: 0 8rpx 30rpx rgba(90, 70, 50, .06);
}
.sec-hd { display: flex; align-items: center; margin-bottom: 22rpx; }
.sec-bar { width: 6rpx; height: 26rpx; border-radius: 6rpx; background: #d98657; margin-right: 14rpx; }
.sec-title { font-size: 29rpx; font-weight: 700; color: #3a3531; }
.sec-lead { display: block; font-size: 27rpx; color: #5c554f; line-height: 1.82; }
.sec-note {
  display: block; margin-top: 24rpx; padding-top: 20rpx;
  border-top: 1rpx solid #f2ece4;
  font-size: 21rpx; color: #a9a19a; line-height: 1.7;
}

/* 三段式解读 */
.rd-block { margin-top: 24rpx; }
.rd-block:first-of-type { margin-top: 0; }
.rd-kicker { display: flex; align-items: center; font-size: 24rpx; font-weight: 700; color: #c26f42; margin-bottom: 10rpx; }
.rd-ico {
  width: 32rpx; height: 32rpx; border-radius: 50%; background: #f8ede3; color: #c26f42;
  font-size: 20rpx; text-align: center; line-height: 32rpx; margin-right: 12rpx; flex: 0 0 32rpx;
}
.li { display: flex; margin-top: 14rpx; }
.li-dot { width: 10rpx; height: 10rpx; border-radius: 50%; background: #e2b58f; margin: 14rpx 14rpx 0 0; flex: 0 0 10rpx; }
.li-tx { flex: 1; font-size: 26rpx; color: #5c554f; line-height: 1.78; }
.rd-support {
  display: flex; align-items: flex-start; background: #faf3ea;
  border-radius: 20rpx; padding: 20rpx 22rpx; margin-top: 28rpx;
}
.rs-ico {
  width: 32rpx; height: 32rpx; border-radius: 50%; background: #e9c9ae; color: #8a5a36;
  font-size: 24rpx; text-align: center; line-height: 32rpx; margin-right: 14rpx; flex: 0 0 32rpx; font-weight: 700;
}
.rs-tx { flex: 1; font-size: 24rpx; color: #8a6b52; line-height: 1.7; }

/* 维度 */
.dim { margin-top: 26rpx; }
.dim:first-of-type { margin-top: 6rpx; }
.dim-top { display: flex; align-items: center; justify-content: space-between; }
.dim-label { font-size: 25rpx; color: #807870; }
.dim-level { font-size: 22rpx; color: #b0845f; background: #faf1e7; padding: 4rpx 16rpx; border-radius: 18rpx; }
.dim-track { height: 10rpx; border-radius: 10rpx; background: #f0e9e0; margin-top: 12rpx; overflow: hidden; }
.dim-fill { height: 100%; border-radius: 10rpx; background: linear-gradient(90deg, #e4b46a, #d98657); }

/* 分数参考（折叠） */
.sr-row { display: flex; align-items: center; justify-content: space-between; }
.sr-label { font-size: 26rpx; font-weight: 600; color: #7a716a; }
.sr-toggle { font-size: 22rpx; color: #c26f42; }
.sr-detail { margin-top: 16rpx; }

/* 咨询钩子 */
.consult-ico { font-size: 56rpx; }
.consult-t { display: block; font-size: 28rpx; font-weight: 700; color: #3a3531; }
.consult-s { display: block; font-size: 22rpx; color: #8c8378; margin-top: 6rpx; }

/* 操作区 */
.act-primary {
  height: 92rpx; line-height: 92rpx; width: 100%; border-radius: 24rpx; border: none;
  background: linear-gradient(135deg, #d98657, #c26f42); color: #fff;
  font-size: 30rpx; font-weight: 700; box-shadow: 0 10rpx 24rpx rgba(217, 134, 87, .3);
}
.act-primary::after { border: none; }
.act-row { display: flex; margin-top: 18rpx; }
.act-ghost {
  flex: 1; min-width: 0; height: 84rpx; line-height: 84rpx; width: auto;
  border-radius: 22rpx; border: 2rpx solid #efe3d5; background: #fff;
  color: #8c8378; font-size: 26rpx; font-weight: 500;
}
.act-ghost::after { border: none; }
.act-ghost + .act-ghost { margin-left: 18rpx; }

.foot { display: block; text-align: center; font-size: 21rpx; color: #b3aaa2; line-height: 1.7; padding: 30rpx 24rpx 0; }

/* 加载态 */
.loading { display: flex; align-items: center; justify-content: center; padding: 120rpx 0; }
.loading-dot { width: 14rpx; height: 14rpx; border-radius: 50%; background: #d98657; margin-right: 14rpx; }
.loading-tx { font-size: 25rpx; color: #8c8378; }
</style>
