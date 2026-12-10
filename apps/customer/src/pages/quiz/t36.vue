<template>
  <view class="proto-page">
    <view class="statusbar"><text>9:41</text><text class="sb-r">●●● 📶 ▰</text></view>
    <scroll-view class="screen-scroll" scroll-y>
      <view class="pg">
        <view class="hd">
          <view class="hd-back" @tap="onBack">‹</view>
          <view class="hd-title">我们的对比</view>
        </view>

        <view v-if="loading" class="card center tiny">正在生成对比…</view>

        <template v-else-if="report">
          <!-- ========== 类型互测 ========== -->
          <template v-if="report.mode === 'type_match' && report.comparison">
            <view class="compare-hero">
              <view class="ch-tag">🤝 好友互测</view>
              <view class="ch-pair">
                <view class="ch-side">
                  <view class="ch-emoji">{{ selfReading?.emoji || '🌱' }}</view>
                  <view class="ch-name">{{ report.comparison.selfLabel || '你' }}</view>
                  <view class="ch-who">你</view>
                </view>
                <view class="ch-vs">×</view>
                <view class="ch-side">
                  <view class="ch-emoji">{{ partnerReading?.emoji || '🌿' }}</view>
                  <view class="ch-name">{{ report.comparison.partnerLabel || '好友' }}</view>
                  <view class="ch-who">好友</view>
                </view>
              </view>
            </view>

            <view class="card reading-card" v-if="report.comparison.reading">
              <view class="sec-title"><text class="bar"></text>你们怎么互补</view>
              <view class="reading-tx">{{ report.comparison.reading }}</view>
              <view class="neutral-note">差异没有好坏，只是两个人各自的倾向。这份描述仅供彼此了解。</view>
            </view>

            <view class="card self-card" v-if="selfReading">
              <view class="sec-title"><text class="bar"></text>你 · {{ selfReading.label }}</view>
              <view class="self-tagline">{{ selfReading.tagline }}</view>
              <view class="self-summary">{{ selfReading.summary }}</view>
            </view>
            <view class="card self-card" v-if="partnerReading">
              <view class="sec-title"><text class="bar"></text>好友 · {{ partnerReading.label }}</view>
              <view class="self-tagline">{{ partnerReading.tagline }}</view>
              <view class="self-summary">{{ partnerReading.summary }}</view>
            </view>
          </template>

          <!-- ========== 换位思考雷达 ========== -->
          <template v-else-if="report.mode === 'perspective' && report.radar">
            <view class="compare-hero">
              <view class="ch-tag">🔄 换位思考</view>
              <view class="ch-title">我眼中的我 · 朋友眼中的我</view>
              <view class="ch-sub">两个角度叠在一起，看看差在哪里</view>
            </view>

            <view class="card radar-card">
              <canvas canvas-id="radarCanvas" id="radarCanvas" class="radar-canvas" type="2d" />
              <view class="legend">
                <view class="lg"><view class="lg-dot self" />你眼中的自己</view>
                <view class="lg"><view class="lg-dot partner" />朋友眼中的你</view>
              </view>
              <view class="radar-note">分数越高表示该维度越紧绷，不代表能力高低。</view>
            </view>

            <view class="card diff-card" v-if="report.radar.diffs?.length">
              <view class="sec-title"><text class="bar"></text>差异解读</view>
              <view v-for="(d, i) in report.radar.diffs" :key="d.key" class="diff-row">
                <view class="diff-head">
                  <text class="diff-nm">{{ d.label }}</text>
                  <text class="diff-val" :class="{ up: d.diff > 0, down: d.diff < 0 }">
                    {{ d.diff > 0 ? '+' : '' }}{{ d.diff }}
                  </text>
                </view>
                <view class="diff-copy">{{ d.copy.replace('{dim}', d.label) }}</view>
              </view>
              <view class="neutral-note">{{ report.disclaimer }}</view>
            </view>
          </template>

          <view class="footer-tip">
            差异描述仅供彼此了解，不构成心理诊断。若你或朋友正经历难以承受的情绪，可拨打 12356 心理援助热线。
          </view>
        </template>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { quizApi, type PairingReport } from '../../api/quiz';
import { go } from '../../utils/quiz-nav';

const loading = ref(true);
const report = ref<PairingReport | null>(null);
const reportId = ref('');

const selfReading = computed(() => report.value?.comparison?.selfReading ?? null);
const partnerReading = computed(() => report.value?.comparison?.partnerReading ?? null);

onMounted(async () => {
  const pages = getCurrentPages();
  const cur = pages[pages.length - 1] as { options?: Record<string, string> };
  reportId.value = cur?.options?.reportId ?? '';
  if (!reportId.value) {
    loading.value = false;
    uni.showToast({ title: '报告不存在', icon: 'none' });
    return;
  }
  try {
    report.value = await quizApi.pairingReport(reportId.value);
    if (report.value?.mode === 'perspective') {
      await nextTick();
      setTimeout(drawRadar, 120);
    }
  } catch (e) {
    uni.showToast({ title: (e as Error)?.message || '加载失败', icon: 'none' });
  } finally {
    loading.value = false;
  }
});

/** canvas 2D 自绘雷达图（无第三方图表库） */
function drawRadar() {
  const data = report.value?.radar;
  if (!data?.dimensions?.length) return;
  // #ifdef MP-WEIXIN
  const query = uni.createSelectorQuery();
  query
    .select('#radarCanvas')
    .fields({ node: true, size: true })
    .exec((res) => {
      const node = res?.[0]?.node as
        | { width: number; height: number; getContext: (t: string) => CanvasRenderingContext2D }
        | undefined;
      if (!node) return;
      const ctx = node.getContext('2d');
      if (!ctx) return;
      paint(ctx, node.width, node.height, data.dimensions);
    });
  // #endif
  // #ifndef MP-WEIXIN
  const ctx = uni.createCanvasContext('radarCanvas');
  paintLegacy(ctx as unknown as CanvasRenderingContext2D, 600, 560, data.dimensions);
  // #endif
}

function paint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dims: { key: string; label: string; self: number; partner: number; max: number }[],
) {
  const cx = w / 2;
  const cy = h / 2 - 10;
  const r = Math.min(w, h) * 0.34;
  const n = dims.length;
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const point = (i: number, ratio: number) => ({
    x: cx + Math.cos(angle(i)) * r * ratio,
    y: cy + Math.sin(angle(i)) * r * ratio,
  });

  ctx.clearRect(0, 0, w, h);
  // 网格：5 层
  for (let layer = 1; layer <= 5; layer += 1) {
    ctx.beginPath();
    for (let i = 0; i < n; i += 1) {
      const p = point(i, layer / 5);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(150,130,110,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // 轴线 + 维度名
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#7A6E63';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < n; i += 1) {
    const p = point(i, 1);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = 'rgba(150,130,110,0.18)';
    ctx.stroke();
    const lp = point(i, 1.22);
    ctx.fillText(dims[i].label, lp.x, lp.y);
  }
  // 两层多边形
  drawPoly(ctx, dims.map((d) => d.partner / (d.max || 5)), point, 'rgba(90,150,160,0.25)', '#5A96A0');
  drawPoly(ctx, dims.map((d) => d.self / (d.max || 5)), point, 'rgba(199,122,78,0.25)', '#C77A4E');
}

function drawPoly(
  ctx: CanvasRenderingContext2D,
  ratios: number[],
  point: (i: number, ratio: number) => { x: number; y: number },
  fill: string,
  stroke: string,
) {
  ctx.beginPath();
  ratios.forEach((ratio, i) => {
    const p = point(i, Math.max(0, Math.min(1, ratio)));
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
  ratios.forEach((ratio, i) => {
    const p = point(i, Math.max(0, Math.min(1, ratio)));
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = stroke;
    ctx.fill();
  });
}

/** H5 降级：uni 旧版 canvas context 有相同绘图 API 子集 */
function paintLegacy(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dims: { key: string; label: string; self: number; partner: number; max: number }[],
) {
  paint(ctx, w, h, dims);
}

function onBack() {
  go('T01');
}
</script>

<style scoped>
.proto-page { min-height: 100vh; background: #F6F2EC; }
.statusbar { height: 48rpx; display: flex; justify-content: space-between; align-items: center; padding: 0 32rpx; font-size: 22rpx; color: #8B8177; }
.sb-r { letter-spacing: 2rpx; }
.screen-scroll { height: calc(100vh - 48rpx); }
.pg { padding: 0 28rpx 80rpx; }
.hd { height: 88rpx; display: flex; align-items: center; gap: 20rpx; }
.hd-back { width: 56rpx; height: 56rpx; border-radius: 50%; background: #fff; color: #6E6258; font-size: 44rpx; line-height: 52rpx; text-align: center; box-shadow: 0 4rpx 16rpx rgba(90,70,50,.06); }
.hd-title { font-size: 32rpx; font-weight: 700; color: #4A3F36; }
.card { background: #fff; border-radius: 24rpx; padding: 28rpx; margin-bottom: 20rpx; box-shadow: 0 8rpx 24rpx rgba(90,70,50,.05); }
.center { text-align: center; }
.tiny { font-size: 26rpx; color: #8B8177; }
.compare-hero { text-align: center; padding: 32rpx 16rpx 40rpx; }
.ch-tag { font-size: 24rpx; color: #C77A4E; font-weight: 600; }
.ch-title { font-size: 40rpx; font-weight: 800; color: #3E342C; margin-top: 14rpx; }
.ch-sub { font-size: 24rpx; color: #9A8F84; margin-top: 10rpx; }
.ch-pair { display: flex; align-items: center; justify-content: center; gap: 20rpx; margin-top: 26rpx; }
.ch-side { width: 240rpx; }
.ch-emoji { font-size: 88rpx; line-height: 1.2; }
.ch-name { font-size: 28rpx; font-weight: 700; color: #4A3F36; margin-top: 10rpx; }
.ch-who { font-size: 22rpx; color: #A79C91; margin-top: 4rpx; }
.ch-vs { font-size: 36rpx; color: #D8CFC4; }
.sec-title { display: flex; align-items: center; gap: 12rpx; font-size: 28rpx; font-weight: 700; color: #4A3F36; margin-bottom: 18rpx; }
.bar { width: 6rpx; height: 28rpx; border-radius: 6rpx; background: #C77A4E; }
.reading-tx { font-size: 28rpx; color: #5A4E43; line-height: 1.8; }
.neutral-note { font-size: 22rpx; color: #A79C91; line-height: 1.7; margin-top: 18rpx; }
.self-tagline { font-size: 25rpx; color: #C77A4E; font-weight: 600; margin-bottom: 12rpx; }
.self-summary { font-size: 25rpx; color: #7A6E63; line-height: 1.8; }
.radar-card { padding: 20rpx; }
.radar-canvas { width: 100%; height: 620rpx; }
.legend { display: flex; justify-content: center; gap: 40rpx; margin-top: 10rpx; }
.lg { display: flex; align-items: center; gap: 10rpx; font-size: 23rpx; color: #7A6E63; }
.lg-dot { width: 18rpx; height: 18rpx; border-radius: 50%; }
.lg-dot.self { background: #C77A4E; }
.lg-dot.partner { background: #5A96A0; }
.radar-note { text-align: center; font-size: 21rpx; color: #A79C91; margin-top: 16rpx; }
.diff-row { padding: 18rpx 0; border-bottom: 2rpx solid #F2ECE4; }
.diff-row:last-child { border-bottom: none; }
.diff-head { display: flex; justify-content: space-between; align-items: center; }
.diff-nm { font-size: 27rpx; color: #4A3F36; font-weight: 600; }
.diff-val { font-size: 26rpx; font-weight: 700; color: #9A8F84; }
.diff-val.up { color: #C77A4E; }
.diff-val.down { color: #5A96A0; }
.diff-copy { font-size: 24rpx; color: #7A6E63; line-height: 1.7; margin-top: 10rpx; }
.footer-tip { font-size: 22rpx; color: #A79C91; line-height: 1.8; text-align: center; padding: 20rpx 30rpx; }
</style>
