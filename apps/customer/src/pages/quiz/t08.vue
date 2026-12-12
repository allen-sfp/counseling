<template>
  <view class="quiz-page poster-page">
    <view class="pp-nav">
      <view class="nav-circle" @click="back"><text class="nav-arrow">‹</text></view>
      <text class="nav-title">分享海报</text>
      <text class="nav-hint">可保存到相册</text>
    </view>

    <!-- 预览：与 canvas 版式一致 -->
    <view class="poster">
      <view class="p-glow g1" />
      <view class="p-glow g2" />

      <view class="p-head">
        <image class="p-logo" :src="BRAND_LOGO" mode="aspectFit" />
        <view class="p-brand">
          <text class="pb-name">拾光心理</text>
          <text class="pb-en">SEEKSOUL</text>
        </view>
        <text class="p-kind">{{ kindText }}</text>
      </view>

      <view class="p-rule" />

      <text class="p-quiz">{{ name }}</text>
      <text class="p-label">{{ label }}</text>
      <text v-if="tagline" class="p-tagline">{{ tagline }}</text>

      <view class="p-metric">
        <view class="pm-row">
          <text class="pm-num">{{ metricMain }}</text>
          <text class="pm-unit">{{ metricUnit }}</text>
        </view>
        <text class="pm-cap">{{ metricCap }}</text>
      </view>

      <view class="p-rule2" />
      <text class="p-slogan">看见自己，是改变的开始</text>

      <view class="p-foot">
        <image class="p-qr-img" :src="MINI_QR_SRC" mode="aspectFit" />
        <view class="p-foot-tx">
          <text class="p-foot-t">扫码测测你的{{ name }}</text>
          <text class="p-foot-s">拾光心理 · 自我觉察工具</text>
        </view>
      </view>
    </view>

    <view class="pp-act">
      <button class="act-primary" :disabled="saving" @click="savePoster">
        {{ saving ? '生成中…' : '保存海报到相册' }}
      </button>
      <button class="act-ghost" open-type="share">分享给好友</button>
      <text class="act-note">海报仅含结果类型与品牌信息，不含作答明细与个人身份</text>
    </view>

    <!-- 离屏画布：仅用于导出图片 -->
    <canvas
      canvas-id="posterCanvas"
      class="poster-canvas"
      :style="{ width: CW + 'px', height: CH + 'px' }"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShareAppMessage } from '@dcloudio/uni-app';
import { BRAND_LOGO } from '../../utils/brand-logo';
import { safeDecodeParam } from '../../utils/param-decode';
import { goHome } from '../../utils/quiz-nav';

const CW = 600;
const CH = 900;
/** 小程序码：放在 static 目录，预览与 canvas 导出共用 */
const MINI_QR_SRC = '/static/gh_e6c146d6c1e0_258.jpg';

const quizId = ref('');
const name = ref('心理测评');
const kind = ref('');
const label = ref('');
const tagline = ref('');
const percent = ref<number | null>(null);
const level = ref('');
const total = ref('');
const totalMax = ref('');
const saving = ref(false);

const isFun = computed(() => (kind.value ? kind.value !== 'scale' : percent.value !== null));
const kindText = computed(() => (isFun.value ? '趣味测试' : '专业测评'));

const metricMain = computed(() => {
  if (isFun.value) return percent.value !== null ? String(percent.value) : '·';
  return total.value || '--';
});
const metricUnit = computed(() => {
  if (isFun.value) return percent.value !== null ? '%' : '';
  return `/ ${totalMax.value || '--'}`;
});
const metricCap = computed(() => (isFun.value ? '类型匹配度' : '量表总分'));

function back() {
  // v1.3：深链/单页栈（如从分享直接进入）时 navigateBack 无上级可退，静默失败=点了没反应。
  // 有上级就返回，否则回首页，保证按钮永远有响应。
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack({ fail: () => goHome() });
  } else {
    goHome();
  }
}

onLoad((options) => {
  quizId.value = options?.quizId ? safeDecodeParam(options.quizId) : '';
  // v0.7.19：用容错解码替代裸 decodeURIComponent。
  // 平台可能已自动解码一次，裸解会在文案含 % 时抛 URIError 中断整段赋值，
  // 导致结论/标签显示成 %E4%BD%A0 编码串或整页数据丢失。
  name.value = options?.name ? safeDecodeParam(options.name) : '心理测评';
  kind.value = options?.kind ? safeDecodeParam(options.kind) : '';
  label.value = options?.label ? safeDecodeParam(options.label) : '';
  tagline.value = options?.tagline ? safeDecodeParam(options.tagline) : '';
  level.value = options?.level ? safeDecodeParam(options.level) : '';
  total.value = options?.total || '';
  totalMax.value = options?.totalMax || '';
  const p = Number(options?.percent);
  percent.value = Number.isFinite(p) && options?.percent !== undefined && options?.percent !== '' ? p : null;
});

/**
 * v1.1 修复：转发弹窗 %E4%BD%A0 乱码。
 * 海报页跳转时 URL 带了一堆 encodeURIComponent 中文参数，
 * 本页虽有「分享给好友」按钮却没定义 onShareAppMessage，微信转发弹窗退回用
 * 原始路由参数当标题/path → 好友看到编码串乱码。
 * 现在标题用已解码的 label/name，path 回首页（海报页依赖参数，转发回本页会丢数据）。
 */
onShareAppMessage(() => ({
  title: label.value ? `${name.value} · ${label.value}` : `${name.value} · 来测一测`,
  path: '/pages/quiz/t01',
}));

/* ---------------- canvas 绘制工具 ---------------- */

function roundRect(ctx: UniApp.CanvasContext, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - r);
  ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}

function useFont(ctx: UniApp.CanvasContext, size: number, bold = false) {
  ctx.setFontSize(size);
  if (bold) {
    try { (ctx as unknown as { font: string }).font = `bold ${size}px -apple-system, "PingFang SC", sans-serif`; } catch { /* 老基础库忽略 */ }
  }
}

/** canvas 无自动换行，按宽度折行 */
function wrap(ctx: UniApp.CanvasContext, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const ch of text) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** 单行超宽则截断加省略号 */
function ellipsis(ctx: UniApp.CanvasContext, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out + '…';
}

/** 单行字号自适应：字多就缩小，避免长类型名被截断 */
function fitSize(ctx: UniApp.CanvasContext, text: string, maxWidth: number, base: number, min: number): number {
  let size = base;
  while (size > min) {
    ctx.setFontSize(size);
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
  return min;
}

/* ---------------- 导出 ---------------- */

/** canvas 要的是可绘制路径：mp 端把 base64 落盘成文件，H5 直接用 data URI */
function resolveLogoPath(): Promise<string | null> {
  // #ifdef H5
  return Promise.resolve(BRAND_LOGO);
  // #endif
  // #ifndef H5
  return new Promise((resolve) => {
    try {
      const wxo = (globalThis as unknown as { wx?: { env?: { USER_DATA_PATH?: string } } }).wx;
      const base = wxo?.env?.USER_DATA_PATH;
      const fsm = (uni as unknown as { getFileSystemManager?: () => any }).getFileSystemManager?.();
      if (!base || !fsm) return resolve(null);
      const filePath = `${base}/brand-logo.png`;
      fsm.writeFile({
        filePath,
        data: BRAND_LOGO.replace(/^data:image\/png;base64,/, ''),
        encoding: 'base64',
        success: () => resolve(filePath),
        fail: () => resolve(null),
      });
    } catch {
      resolve(null);
    }
  });
  // #endif
}

/** static 里的图片 → canvas 可绘制路径：H5 直接用 src，小程序用 getImageInfo 取本地路径 */
function resolveStaticImagePath(src: string): Promise<string | null> {
  // #ifdef H5
  return Promise.resolve(src);
  // #endif
  // #ifndef H5
  return new Promise((resolve) => {
    uni.getImageInfo({
      src,
      success: (res) => resolve(res.path || null),
      fail: () => resolve(null),
    });
  });
  // #endif
}

async function renderCanvas(): Promise<string> {
  const [logoPath, qrPath] = await Promise.all([
    resolveLogoPath(),
    resolveStaticImagePath(MINI_QR_SRC),
  ]);
  return new Promise((resolve, reject) => {
    const ctx = uni.createCanvasContext('posterCanvas');

    // 背景：与封面同一色系
    const grad = ctx.createLinearGradient(0, 0, 0, CH);
    grad.addColorStop(0, '#CF8357');
    grad.addColorStop(0.56, '#B3603B');
    grad.addColorStop(1, '#96502F');
    ctx.setFillStyle(grad);
    ctx.fillRect(0, 0, CW, CH);

    // 装饰圆
    ctx.setGlobalAlpha(0.09);
    ctx.setFillStyle('#ffffff');
    ctx.beginPath();
    ctx.arc(CW + 40, 30, 300, 0, Math.PI * 2);
    ctx.fill();
    ctx.setGlobalAlpha(0.06);
    ctx.beginPath();
    ctx.arc(-30, 520, 250, 0, Math.PI * 2);
    ctx.fill();
    ctx.setGlobalAlpha(1);

    ctx.setTextAlign('left');

    // 头部：白底圆角方块托 logo
    roundRect(ctx, 52, 64, 96, 96, 26);
    ctx.setFillStyle('#ffffff');
    ctx.fill();

    useFont(ctx, 26, true);
    ctx.setFillStyle('#ffffff');
    ctx.fillText('拾光心理', 170, 112);

    useFont(ctx, 15);
    ctx.setFillStyle('rgba(255,255,255,0.5)');
    ctx.fillText('S E E K S O U L', 171, 140);

    // 类型标签
    const kindCanvasText = kindText.value;
    useFont(ctx, 19);
    const pillW = ctx.measureText(kindCanvasText).width + 40;
    const pillX = CW - 52 - pillW;
    roundRect(ctx, pillX, 78, pillW, 44, 22);
    ctx.setFillStyle('rgba(255,255,255,0.16)');
    ctx.fill();
    ctx.setFillStyle('#ffffff');
    ctx.fillText(kindCanvasText, pillX + 20, 106);

    // 分隔线
    ctx.setStrokeStyle('rgba(255,255,255,0.18)');
    ctx.setLineWidth(1);
    ctx.beginPath();
    ctx.moveTo(52, 200);
    ctx.lineTo(CW - 52, 200);
    ctx.stroke();

    // 测评名
    useFont(ctx, 22);
    ctx.setFillStyle('rgba(255,255,255,0.68)');
    ctx.fillText(ellipsis(ctx, name.value, CW - 104), 52, 256);

    // 主标题：类型 / 等级
    const title = label.value || '测评结果';
    const titleSize = fitSize(ctx, title, CW - 104, 58, 34);
    useFont(ctx, titleSize, true);
    ctx.setFillStyle('#ffffff');
    ctx.fillText(ellipsis(ctx, title, CW - 104), 52, 332);

    // 副标题
    if (tagline.value) {
      useFont(ctx, 24);
      ctx.setFillStyle('rgba(255,255,255,0.82)');
      let ty = 378;
      wrap(ctx, tagline.value, CW - 104).slice(0, 2).forEach((line) => {
        ctx.fillText(line, 52, ty);
        ty += 34;
      });
    }

    // 指标
    const main = metricMain.value;
    const unit = metricUnit.value;
    useFont(ctx, isFun.value ? 84 : 72, true);
    ctx.setFillStyle('#ffffff');
    ctx.fillText(main, 52, 546);
    const mainW = ctx.measureText(main).width;
    if (unit) {
      useFont(ctx, 30);
      ctx.setFillStyle('rgba(255,255,255,0.78)');
      ctx.fillText(unit, 52 + mainW + 12, 546);
    }
    useFont(ctx, 21);
    ctx.setFillStyle('rgba(255,255,255,0.62)');
    ctx.fillText(metricCap.value, 52, 588);

    // 短分隔 + slogan
    ctx.setStrokeStyle('rgba(255,255,255,0.2)');
    ctx.beginPath();
    ctx.moveTo(132, 622);
    ctx.lineTo(CW - 132, 622);
    ctx.stroke();

    ctx.setTextAlign('center');
    useFont(ctx, 22);
    ctx.setFillStyle('rgba(255,255,255,0.72)');
    ctx.fillText('看见自己，是改变的开始', CW / 2, 664);
    ctx.setTextAlign('left');

    // 底部白色信息带（顶部圆角、底部直角）
    roundRect(ctx, 0, 702, CW, CH - 702 + 32, 32);
    ctx.setFillStyle('#ffffff');
    ctx.fill();
    ctx.fillRect(0, CH - 32, CW, 32);

    // 小程序码：白底圆角衬 + 图片；取不到图片时退回占位文字，不阻断导出
    roundRect(ctx, 52, 744, 128, 128, 20);
    ctx.setFillStyle('#ffffff');
    ctx.fill();
    if (qrPath) {
      ctx.drawImage(qrPath, 56, 748, 120, 120);
    } else {
      ctx.setTextAlign('center');
      useFont(ctx, 18);
      ctx.setFillStyle('#B9AC9E');
      ctx.fillText('小程序码', 116, 814);
      ctx.setTextAlign('left');
    }

    useFont(ctx, 25, true);
    ctx.setFillStyle('#3A3531');
    ctx.fillText(ellipsis(ctx, `扫码测测你的${name.value}`, 336), 210, 790);
    useFont(ctx, 19);
    ctx.setFillStyle('#A9A19A');
    ctx.fillText('拾光心理 · 自我觉察工具', 210, 826);
    useFont(ctx, 18);
    ctx.setFillStyle('#C9BDB1');
    ctx.fillText('看见自己，是改变的开始', 210, 856);

    // 最后贴 logo（不遮挡其他内容），取不到也不阻断导出
    if (logoPath) ctx.drawImage(logoPath, 57, 69, 86, 86);

    ctx.draw(false, () => {
      uni.canvasToTempFilePath({
        canvasId: 'posterCanvas',
        width: CW,
        height: CH,
        destWidth: CW * 2,
        destHeight: CH * 2,
        success: (res) => resolve(res.tempFilePath),
        fail: () => reject(new Error('canvas export failed')),
      });
    });
  });
}

async function savePoster() {
  if (saving.value) return;
  saving.value = true;
  try {
    const filePath = await renderCanvas();
    // #ifdef H5
    uni.previewImage({ urls: [filePath] });
    uni.showToast({ title: '长按图片可保存', icon: 'none' });
    // #endif
    // #ifndef H5
    uni.saveImageToPhotosAlbum({
      filePath,
      success: () => uni.showToast({ title: '已保存到相册', icon: 'success' }),
      fail: (err) => {
        if (String(err?.errMsg || '').includes('auth deny')) {
          uni.showModal({
            title: '需要相册权限',
            content: '请在设置中允许保存图片到相册',
            confirmText: '去设置',
            success: (r) => { if (r.confirm) uni.openSetting({}); },
          });
        } else {
          uni.showToast({ title: '保存失败，可长按海报截图', icon: 'none' });
        }
      },
    });
    // #endif
  } catch {
    uni.showToast({ title: '生成失败，请重试', icon: 'none' });
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.poster-page { padding: 0 32rpx 48rpx; }

/* 顶栏 */
.pp-nav { display: flex; align-items: center; height: 96rpx; }
.nav-circle {
  width: 64rpx; height: 64rpx; border-radius: 50%;
  background: #fff; display: flex; align-items: center; justify-content: center;
  box-shadow: 0 4rpx 16rpx rgba(90, 70, 50, .08);
}
.nav-arrow { font-size: 44rpx; color: #6b625b; line-height: 1; margin-top: -6rpx; }
.nav-title { font-size: 26rpx; color: #8c8378; margin-left: 20rpx; }
.nav-hint { font-size: 22rpx; color: #b3aaa2; margin-left: auto; }

/* 海报本体 */
.poster {
  position: relative;
  overflow: hidden;
  border-radius: 36rpx;
  padding: 44rpx 40rpx 0;
  background: linear-gradient(160deg, #cf8357 0%, #b3603b 56%, #96502f 100%);
  box-shadow: 0 20rpx 48rpx rgba(150, 80, 47, .26);
}
.p-glow { position: absolute; border-radius: 50%; }
.p-glow.g1 { width: 460rpx; height: 460rpx; right: -170rpx; top: -160rpx; background: rgba(255, 255, 255, .09); }
.p-glow.g2 { width: 340rpx; height: 340rpx; left: -140rpx; bottom: 240rpx; background: rgba(255, 255, 255, .06); }

.p-head { display: flex; align-items: center; }
.p-logo {
  width: 108rpx; height: 108rpx; border-radius: 28rpx;
  background: #fff; padding: 6rpx; flex: 0 0 108rpx;
}
.p-brand { margin-left: 20rpx; }
.pb-name { display: block; font-size: 27rpx; font-weight: 700; color: #fff; letter-spacing: 1rpx; line-height: 1.2; }
.pb-en { display: block; font-size: 16rpx; color: rgba(255, 255, 255, .5); letter-spacing: 4rpx; margin-top: 4rpx; }
.p-kind {
  margin-left: auto;
  font-size: 21rpx; color: #fff;
  background: rgba(255, 255, 255, .16);
  padding: 9rpx 20rpx; border-radius: 26rpx;
}

.p-rule { height: 1rpx; background: rgba(255, 255, 255, .18); margin: 32rpx 0 30rpx; }

.p-quiz {
  display: block; font-size: 23rpx; color: rgba(255, 255, 255, .68);
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
}
.p-label {
  display: block; font-size: 60rpx; font-weight: 800; color: #fff;
  line-height: 1.24; letter-spacing: 1rpx; margin-top: 12rpx;
}
.p-tagline { display: block; font-size: 25rpx; color: rgba(255, 255, 255, .82); line-height: 1.62; margin-top: 14rpx; }

.p-metric { margin-top: 46rpx; }
.pm-row { display: flex; align-items: flex-end; }
.pm-num { font-size: 84rpx; font-weight: 800; color: #fff; line-height: 1; letter-spacing: -1rpx; }
.pm-unit { font-size: 30rpx; color: rgba(255, 255, 255, .78); font-weight: 600; margin: 0 0 10rpx 12rpx; }
.pm-cap { display: block; font-size: 21rpx; color: rgba(255, 255, 255, .62); letter-spacing: 2rpx; margin-top: 14rpx; }

.p-rule2 { height: 1rpx; width: 320rpx; background: rgba(255, 255, 255, .2); margin: 44rpx auto 0; }
.p-slogan {
  display: block; text-align: center; font-size: 22rpx;
  color: rgba(255, 255, 255, .72); letter-spacing: 2rpx; margin-top: 32rpx;
}

/* 底部白色信息带：负外边距做通栏 */
.p-foot {
  display: flex; align-items: center;
  margin: 34rpx -40rpx 0;
  padding: 36rpx 40rpx 42rpx;
  background: #fff;
  border-radius: 32rpx 32rpx 0 0;
}
.p-qr-img {
  width: 140rpx; height: 140rpx; border-radius: 18rpx; flex: 0 0 140rpx;
  background: #fff;
}
.p-foot-tx { flex: 1; min-width: 0; margin-left: 26rpx; }
.p-foot-t { display: block; font-size: 26rpx; font-weight: 700; color: #3a3531; }
.p-foot-s { display: block; font-size: 20rpx; color: #a9a19a; margin-top: 10rpx; }

/* 操作区 */
.pp-act {
  background: #fff; border-radius: 32rpx; padding: 30rpx 30rpx 26rpx;
  margin-top: 24rpx; box-shadow: 0 8rpx 30rpx rgba(90, 70, 50, .06);
}
.act-primary {
  height: 92rpx; line-height: 92rpx; width: 100%;
  border-radius: 24rpx; border: none;
  background: linear-gradient(135deg, #d98657, #c26f42);
  color: #fff; font-size: 30rpx; font-weight: 700;
  box-shadow: 0 10rpx 24rpx rgba(217, 134, 87, .3);
}
.act-primary::after { border: none; }
.act-primary[disabled] { opacity: .7; color: #fff; background: linear-gradient(135deg, #d98657, #c26f42); }
.act-ghost {
  height: 84rpx; line-height: 84rpx; width: 100%;
  border-radius: 22rpx; border: 2rpx solid #e8d8c8;
  background: #fff; color: #8c8378; font-size: 26rpx; margin-top: 18rpx;
}
.act-ghost::after { border: none; }
.act-note {
  display: block; text-align: center; font-size: 20rpx; color: #b3aaa2;
  margin-top: 22rpx; line-height: 1.6;
}

.poster-canvas { position: fixed; left: -2000px; top: 0; }
</style>
