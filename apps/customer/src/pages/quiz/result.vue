<template>
  <view class="quiz-page result">
    <!-- v1.0 勋章解锁浮层：本次提交有解锁时自动弹出 -->
    <BadgeUnlockToast :keys="quizStore.state.newBadges" />

    <!-- 顶栏：返回 + 首页（去掉 emoji） -->
    <view class="res-nav">
      <view class="nav-circle" @click="goBack"><text class="nav-arrow">‹</text></view>
      <text class="nav-title">测评结果</text>
      <text class="nav-home" @click="goHome">首页</text>
    </view>

    <!-- 结果封面：深色底 + 大字标题，和白色内容卡形成层次 -->
    <view class="cover">
      <view class="cover-glow g1" />
      <view class="cover-glow g2" />

      <view class="cover-head">
        <image class="cover-logo" :src="BRAND_LOGO" mode="aspectFit" />
        <view class="cover-brand">
          <text class="cb-name">拾光心理</text>
          <text class="cb-en">SEEKSOUL</text>
        </view>
        <text class="cover-kind">{{ isFun ? '趣味测试' : '专业测评' }}</text>
      </view>

      <view class="cover-rule" />

      <view v-if="isFun && reading?.emoji" class="cover-avatar">{{ reading.emoji }}</view>
      <text class="cover-quiz">{{ name }}</text>
      <!-- 趣味题用大字类型名；量表等级由下方 cover-level 徽章显示，避免重复 -->
      <text v-if="ready && isFun" class="cover-label">{{ headline }}</text>
      <!-- 拉报告期间用骨架条占位，避免闪出「测评完成」这类兜底文案 -->
      <view v-if="!ready" class="cover-skel" />
      <text v-if="isFun && tagline" class="cover-tagline">{{ tagline }}</text>

      <!-- 趣味：类型匹配度 -->
      <view v-if="isFun && matchPercent !== null" class="cover-metric">
        <view class="cm-row">
          <text class="cm-num">{{ matchPercent }}</text>
          <text class="cm-unit">%</text>
        </view>
        <text class="cm-cap">类型匹配度</text>
        <view class="cm-track">
          <view class="cm-fill" :style="{ width: matchPercent + '%' }" />
        </view>
      </view>

      <!-- 量表：等级为主（v1.2：不再主打分数，避免对号入座；分数弱化到报告内参考） -->
      <view v-else-if="!isFun && ready" class="cover-level">
        <view class="cl-badge">
          <text class="cl-label">{{ headline }}</text>
        </view>
        <text class="cl-cap">本次测评结果</text>
      </view>

      <text class="cover-slogan">看见自己，是改变的开始</text>
    </view>

    <!-- 报告未到前不渲染结果卡片，避免空卡片闪现 -->
    <view v-if="!ready" class="loading">
      <view class="loading-dot" />
      <text class="loading-tx">正在生成结果…</text>
    </view>

    <template v-if="ready">
      <!-- ========== 趣味题：类型解读 ========== -->
      <view v-if="isFun && reading" class="sec">
        <view class="sec-hd">
          <view class="sec-bar" />
          <text class="sec-title">关于「{{ reading.label }}」</text>
        </view>
        <text class="sec-lead">{{ reading.summary }}</text>

        <view v-if="reading.traits?.length" class="block">
          <text class="block-kicker">常见表现</text>
          <view v-for="(t, i) in reading.traits" :key="'t' + i" class="li">
            <view class="li-dot" />
            <text class="li-tx">{{ t }}</text>
          </view>
        </view>

        <view v-if="reading.strengths?.length" class="block">
          <text class="block-kicker">这份倾向带来的优势</text>
          <view v-for="(s, i) in reading.strengths" :key="'s' + i" class="li">
            <view class="li-dot" />
            <text class="li-tx">{{ s }}</text>
          </view>
        </view>

        <view v-if="reading.tips?.length" class="block">
          <text class="block-kicker">可以试试</text>
          <view v-for="(p, i) in reading.tips" :key="'p' + i" class="li">
            <view class="li-dot" />
            <text class="li-tx">{{ p }}</text>
          </view>
        </view>

        <text class="sec-note">
          匹配度＝与你所选答案相符的题数占比，反映本次作答的倾向，不是分数高低，也不代表能力好坏。以上为倾向性描述，供自我觉察参考，不构成任何诊断或评价。
        </text>
      </view>

      <!-- ========== 量表：结论（v1.2 结构化三段式） ========== -->
      <template v-if="!isFun">
        <view v-if="scaleRead" class="sec sec-conclusion">
          <view class="sec-hd">
            <view class="sec-bar" />
            <text class="sec-title">测评结论</text>
          </view>
          <!-- 现状解读 -->
          <view class="rd-block">
            <view class="rd-kicker"><text class="rd-ico">◎</text><text>这个结果说明什么</text></view>
            <text class="sec-lead">{{ scaleRead.situation }}</text>
          </view>
          <!-- 可操作建议 -->
          <view v-if="scaleRead.advice?.length" class="rd-block">
            <view class="rd-kicker"><text class="rd-ico">✦</text><text>现在可以试试</text></view>
            <view v-for="(a, i) in scaleRead.advice" :key="'a' + i" class="li">
              <view class="li-dot" />
              <text class="li-tx">{{ a }}</text>
            </view>
          </view>
          <!-- 求助提示：有内容才显示，价值中立 -->
          <view v-if="scaleRead.support" class="rd-support">
            <text class="rs-ico">＋</text>
            <text class="rs-tx">{{ scaleRead.support }}</text>
          </view>
        </view>
        <!-- 兜底：解读库无此等级时仍显示原有单句结论 -->
        <view v-else-if="conclusion" class="sec sec-conclusion">
          <view class="sec-hd">
            <view class="sec-bar" />
            <text class="sec-title">测评结论</text>
          </view>
          <text class="sec-lead">{{ conclusion }}</text>
        </view>

        <!-- 维度分概览 -->
        <view v-if="dimensions.length" class="sec">
          <view class="sec-hd">
            <view class="sec-bar" />
            <text class="sec-title">维度分析</text>
          </view>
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

        <!-- 完整报告入口 -->
        <view v-if="reportId" class="entry" @click="goFullReport">
          <view class="entry-main">
            <text class="entry-t">查看完整报告</text>
            <text class="entry-s">维度深度解读 · 成因分析 · 可操作建议</text>
          </view>
          <view class="entry-arrow"><text class="entry-arrow-tx">›</text></view>
        </view>
      </template>

      <!-- v1.0 好友互测入口（自愿，不强制分享） -->
      <view v-if="isFun && canPair" class="pair-entry" @click="startPairing">
        <view class="pe-main">
          <text class="pe-t">🤝 邀请好友，看看你们有多合</text>
          <text class="pe-s">两人各答一遍，生成专属对比卡 · 不分享也能看自己的结果</text>
        </view>
        <text class="pe-arrow">›</text>
      </view>

      <!-- ========== 分享 / 复测 ========== -->
      <view class="act">
        <button class="act-primary" @click="goPoster">生成分享海报</button>
        <view class="act-row">
          <button class="act-ghost" open-type="share">分享给好友</button>
          <button class="act-ghost" @click="retest">再测一次</button>
        </view>
        <text class="act-note">海报仅含结果类型与品牌信息，不含作答明细与个人身份</text>
      </view>

      <!-- 风险提示（medium） -->
      <view v-if="(score?.riskLevel || report?.riskLevel) === 'medium'" class="risk">
        <text class="risk-t">温馨提醒</text>
        <text class="risk-c">你的回答显示近期可能承受一定压力，若持续困扰，建议寻求专业心理咨询。</text>
      </view>

      <text class="foot">{{ report?.disclaimer || '本报告为自我觉察工具，不作医学诊断，不能替代专业评估。' }}</text>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { quizApi, type FunTypeReading, type ScaleLevelReading, type ScoreResult, type ReportDetail } from '../../api/quiz';
import { go, goHome } from '../../utils/quiz-nav';
import { quizStore } from '../../utils/quiz-store';
import BadgeUnlockToast from '@/components/BadgeUnlockToast.vue';
import { BRAND_LOGO } from '../../utils/brand-logo';
import { safeDecodeParam } from '../../utils/param-decode';
import { showInterstitialAd } from '../../utils/ads';
import { onShareAppMessage } from '@dcloudio/uni-app';

const reportId = ref('');
const quizId = ref('');
const name = ref('测评结果');
const kind = ref('');
const score = ref<ScoreResult | null>(null);
const report = ref<ReportDetail | null>(null);
/** 从 reportId 拉报告期间为 true，避免先渲染一堆空卡片 */
const loading = ref(false);
const ready = computed(() => !loading.value);

/** 计分方法优先取接口下发，路由参数只作兜底（老数据没有 method 字段） */
const method = computed(() => score.value?.method || report.value?.method || '');
const isFun = computed(() => (method.value ? method.value === 'type_match' : kind.value !== 'scale'));

const reading = computed<FunTypeReading | null>(() => score.value?.reading || report.value?.reading || null);
const matchPercent = computed<number | null>(() => {
  if (!isFun.value) return null;
  const p = score.value?.matchPercent ?? report.value?.matchPercent;
  return typeof p === 'number' ? Math.max(0, Math.min(100, p)) : null;
});

const headline = computed(() => {
  if (isFun.value) {
    return reading.value?.label || score.value?.resultLabel || report.value?.resultLabel || score.value?.level || report.value?.level || '你的类型';
  }
  return score.value?.level || report.value?.level || '测评完成';
});
const tagline = computed(() => reading.value?.tagline || '');
const levelText = computed(() => score.value?.level || report.value?.level || '');
const conclusion = computed(() => report.value?.suggestion || score.value?.suggestion || '');
/** v1.2：量表三段式结构化解读，submit 与 report 两条链路都取 */
const scaleRead = computed<ScaleLevelReading | null>(
  () => score.value?.scaleReading ?? report.value?.scaleReading ?? null,
);
const totalNum = computed<number | null>(() => score.value?.total ?? report.value?.total ?? null);
const totalMaxNum = computed<number | null>(() => score.value?.totalMax ?? report.value?.totalMax ?? null);

const dimensions = computed(() => score.value?.dimensions || report.value?.dimensions || []);

function dimPercent(d: { score: number; max?: number }): number {
  const max = d.max || 10;
  return Math.max(0, Math.min(100, Math.round((d.score / max) * 100)));
}

/** v1.2：维度用相对高低的词替代数字，弱化「打分」观感 */
function dimWord(d: { score: number; max?: number }): string {
  const p = dimPercent(d);
  if (p <= 33) return '偏低';
  if (p <= 66) return '适中';
  return '偏高';
}

/** v1.0 接入互测的题显示入口；游客无需登录即可发起（create 接口需登录，先静默登录）
 *  v1.1：星座/智商/游戏三套 type_match 题已补齐 16 组互测对照，一并接入 */
const PAIR_QUIZZES: Record<string, 'type_match' | 'perspective'> = {
  exam_constitution: 'type_match',
  workplace_animal: 'type_match',
  exam_state_dim: 'perspective',
  constellation_vibe: 'type_match',
  iq_style: 'type_match',
  game_persona: 'type_match',
};
const canPair = computed(() => !!PAIR_QUIZZES[quizId.value]);

async function startPairing() {
  const mode = PAIR_QUIZZES[quizId.value];
  if (!mode) return;
  try {
    const res = await quizApi.pairingCreate(quizId.value, mode);
    uni.navigateTo({ url: `/pages/quiz/t35?token=${res.token}&role=self` });
  } catch (e) {
    uni.showToast({ title: (e as Error)?.message || '发起失败', icon: 'none' });
  }
}

function goBack() {
  // v0.9：广告全开后，在测评流程终点（返回）触发一次插屏；adsReady 内置危机会话禁投保护
  showInterstitialAd();
  const pages = getCurrentPages();
  if (pages.length > 1) uni.navigateBack();
  else goHome();
}

function goFullReport() {
  if (!reportId.value) return;
  uni.navigateTo({
    url: `/pages/quiz/report-full?reportId=${reportId.value}&name=${encodeURIComponent(name.value)}`,
  });
}

function goPoster() {
  const params = [
    `quizId=${encodeURIComponent(quizId.value)}`,
    `name=${encodeURIComponent(name.value)}`,
    `kind=${encodeURIComponent(kind.value)}`,
    `label=${encodeURIComponent(headline.value)}`,
    `tagline=${encodeURIComponent(tagline.value)}`,
    `reportId=${encodeURIComponent(reportId.value)}`,
  ];
  if (isFun.value && matchPercent.value !== null) params.push(`percent=${matchPercent.value}`);
  if (!isFun.value && levelText.value) params.push(`level=${encodeURIComponent(levelText.value)}`);
  // 不再依赖路由里的 score，report 兜底（v0.7.13）
  if (!isFun.value && totalNum.value !== null) {
    params.push(`total=${totalNum.value}`, `totalMax=${totalMaxNum.value ?? ''}`);
  }
  uni.navigateTo({ url: `/pages/quiz/t08?${params.join('&')}` });
}

function retest() {
  // v1.3：分享/历史入口可能没有 quizId（只有 reportId），此时从 report 详情回填。
  // 仍拿不到则回首页，不能跳 play —— play 收到空 quizId 会直接 return 并卡在「题目加载中…」。
  const qid = quizId.value || report.value?.quizId || '';
  if (!qid) {
    uni.showToast({ title: '测评信息缺失，请从首页重新选择', icon: 'none' });
    setTimeout(() => goHome(), 600);
    return;
  }
  quizId.value = qid;
  // v0.7.20：redirectTo 而非 navigateTo，避免旧结果页残留在栈中（连点返回会出现重复结果页）。
  // name 仍传给 play.vue 作首帧占位的容错解码兜底，权威名字由 start 接口返回覆盖。
  uni.redirectTo({
    url: `/pages/quiz/play?quizId=${encodeURIComponent(qid)}&name=${encodeURIComponent(name.value)}&kind=${encodeURIComponent(kind.value)}`,
  });
}

onLoad(async (options) => {
  // v0.7.19：上游传入的 name/kind/quizId 经过 encodeURIComponent，
  // 平台已自动解码一次；这里用容错解码兜底，避免编码串残留或含 % 时解码抛错
  quizId.value = safeDecodeParam(options?.quizId);
  name.value = safeDecodeParam(options?.name) || '测评结果';
  kind.value = safeDecodeParam(options?.kind);
  reportId.value = safeDecodeParam(options?.reportId);
  // 兼容旧的深链/历史链接（曾把整个 score 序列化在 score 参数里）
  if (options?.score) {
    try { score.value = JSON.parse(options.score) as ScoreResult; } catch { /* ignore */ }
  }
  if (reportId.value) {
    loading.value = !score.value;
    try {
      report.value = await quizApi.report(reportId.value);
      // v1.3：分享链接只带 reportId、我的页内存兜底记录可能缺 quizId。
      // 用报告详情回填，否则「再测一次」跳 play 会因 quizId 为空卡在「题目加载中…」
      if (!quizId.value && report.value?.quizId) quizId.value = report.value.quizId;
    } catch { /* ignore */ }
    loading.value = false;
  }
});

/**
 * v1.1 修复：转发弹窗 %E4%BD%A0 乱码。
 * 之前本页有「分享给好友」按钮(open-type=share)却没定义 onShareAppMessage，
 * 微信转发弹窗拿不到自定义标题，退回用原始路由参数（含编码串）当标题/path，
 * 于是好友看到 %E4%BD%A0 这类乱码。
 * 现在明确：标题用页面内已解码的中文状态；path 只带 reportId（落地页凭它取权威数据，
 * 不塞任何 encodeURIComponent 过的中文参数），彻底避开编码串。
 */
onShareAppMessage(() => {
  const cleanTitle = headline.value
    ? `${name.value} · ${headline.value}`
    : `${name.value} · 我的测评结果`;
  return {
    title: cleanTitle,
    path: reportId.value
      ? `/pages/quiz/result?reportId=${reportId.value}`
      : '/pages/quiz/t01',
  };
});
</script>

<style scoped>
/* 页面：修复此前 q-card 贴屏幕左右边的满宽问题 */
.result { padding: 0 28rpx 56rpx; }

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

/* ---------- 封面 ---------- */
.cover {
  position: relative;
  overflow: hidden;
  border-radius: 40rpx;
  padding: 40rpx 36rpx 28rpx;
  background: linear-gradient(158deg, #cf8357 0%, #b3603b 56%, #96502f 100%);
  box-shadow: 0 20rpx 48rpx rgba(150, 80, 47, .26);
}
.cover-glow { position: absolute; border-radius: 50%; }
.cover-glow.g1 { width: 420rpx; height: 420rpx; right: -150rpx; top: -190rpx; background: rgba(255, 255, 255, .09); }
.cover-glow.g2 { width: 300rpx; height: 300rpx; left: -120rpx; bottom: -140rpx; background: rgba(255, 255, 255, .06); }

.cover-head { display: flex; align-items: center; }
.cover-logo {
  width: 52rpx; height: 52rpx; border-radius: 14rpx;
  background: #fff; padding: 4rpx; flex: 0 0 52rpx;
}
.cover-brand { margin-left: 16rpx; }
.cb-name { display: block; font-size: 24rpx; font-weight: 700; color: #fff; letter-spacing: 1rpx; line-height: 1.2; }
.cb-en { display: block; font-size: 16rpx; color: rgba(255, 255, 255, .55); letter-spacing: 3rpx; margin-top: 2rpx; }
.cover-kind {
  margin-left: auto;
  font-size: 20rpx; color: #fff;
  background: rgba(255, 255, 255, .16);
  padding: 8rpx 18rpx; border-radius: 28rpx;
}
.cover-rule { height: 1rpx; background: rgba(255, 255, 255, .18); margin: 26rpx 0 28rpx; }

.cover-avatar {
  width: 120rpx; height: 120rpx; border-radius: 32rpx;
  background: rgba(255, 255, 255, .18); border: 2rpx solid rgba(255, 255, 255, .3);
  display: flex; align-items: center; justify-content: center;
  font-size: 76rpx; line-height: 1; margin: 8rpx 0 20rpx;
}
.cover-quiz {
  display: block; font-size: 23rpx; color: rgba(255, 255, 255, .68);
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
}
.cover-label {
  display: block; font-size: 58rpx; font-weight: 800; color: #fff;
  line-height: 1.22; letter-spacing: 1rpx; margin-top: 10rpx;
}
.cover-tagline { display: block; font-size: 25rpx; color: rgba(255, 255, 255, .82); line-height: 1.62; margin-top: 12rpx; }
.cover-skel {
  width: 240rpx; height: 58rpx; border-radius: 14rpx;
  background: rgba(255, 255, 255, .18); margin-top: 12rpx;
}

.cover-metric { margin-top: 30rpx; }
.cm-row { display: flex; align-items: flex-end; }
.cm-num { font-size: 76rpx; font-weight: 800; color: #fff; line-height: 1; letter-spacing: -1rpx; }
.cm-unit { font-size: 30rpx; color: rgba(255, 255, 255, .78); margin: 0 0 8rpx 10rpx; font-weight: 600; }
.cm-cap { display: block; font-size: 21rpx; color: rgba(255, 255, 255, .62); letter-spacing: 2rpx; margin-top: 10rpx; }
.cm-track {
  height: 10rpx; border-radius: 10rpx; margin-top: 20rpx;
  background: rgba(255, 255, 255, .16); overflow: hidden;
}
.cm-fill {
  height: 100%; border-radius: 10rpx; background: #fff;
  box-shadow: 0 0 16rpx rgba(255, 255, 255, .45);
}
/* 量表结果：等级为主（v1.2） */
.cover-level { margin-top: 30rpx; }
.cl-badge {
  display: inline-flex; align-items: center;
  background: rgba(255, 255, 255, .18);
  border: 2rpx solid rgba(255, 255, 255, .35);
  border-radius: 20rpx; padding: 14rpx 34rpx;
}
.cl-label { font-size: 40rpx; font-weight: 800; color: #fff; line-height: 1.2; }
.cl-cap { display: block; font-size: 21rpx; color: rgba(255, 255, 255, .62); letter-spacing: 2rpx; margin-top: 14rpx; }

.cover-slogan {
  display: block; margin-top: 24rpx;
  font-size: 20rpx; color: rgba(255, 255, 255, .5); letter-spacing: 5rpx;
}

/* ---------- 加载态 ---------- */
.loading { display: flex; align-items: center; justify-content: center; padding: 80rpx 0; }
.loading-dot {
  width: 14rpx; height: 14rpx; border-radius: 50%; background: #d98657;
  margin-right: 14rpx;
}
.loading-tx { font-size: 25rpx; color: #8c8378; }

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

.block { margin-top: 30rpx; }
.block-kicker {
  display: block; font-size: 23rpx; font-weight: 700; color: #c26f42;
  letter-spacing: 1rpx; margin-bottom: 12rpx;
}
.li { display: flex; margin-top: 14rpx; }
.li-dot {
  width: 10rpx; height: 10rpx; border-radius: 50%; background: #e2b58f;
  margin: 14rpx 14rpx 0 0; flex: 0 0 10rpx;
}
.li-tx { flex: 1; font-size: 26rpx; color: #5c554f; line-height: 1.78; }

/* 结论卡：左侧强调线 */
.sec-conclusion { border-left: 8rpx solid #d98657; }

/* v1.2 结构化三段式解读 */
.rd-block { margin-top: 24rpx; }
.rd-block:first-of-type { margin-top: 0; }
.rd-kicker {
  display: flex; align-items: center;
  font-size: 24rpx; font-weight: 700; color: #c26f42;
  margin-bottom: 10rpx;
}
.rd-ico {
  width: 32rpx; height: 32rpx; border-radius: 50%;
  background: #f8ede3; color: #c26f42;
  font-size: 20rpx; text-align: center; line-height: 32rpx;
  margin-right: 12rpx; flex: 0 0 32rpx;
}
.rd-support {
  display: flex; align-items: flex-start;
  background: #faf3ea; border-radius: 20rpx;
  padding: 20rpx 22rpx; margin-top: 28rpx;
}
.rs-ico {
  width: 32rpx; height: 32rpx; border-radius: 50%;
  background: #e9c9ae; color: #8a5a36;
  font-size: 24rpx; text-align: center; line-height: 32rpx;
  margin-right: 14rpx; flex: 0 0 32rpx; font-weight: 700;
}
.rs-tx { flex: 1; font-size: 24rpx; color: #8a6b52; line-height: 1.7; }

/* 维度 */
.dim { margin-top: 26rpx; }
.dim:first-of-type { margin-top: 6rpx; }
.dim-top { display: flex; align-items: baseline; justify-content: space-between; }
.dim-label { font-size: 25rpx; color: #807870; }
.dim-score { font-size: 28rpx; font-weight: 700; color: #c26f42; }
.dim-max { font-size: 21rpx; color: #b3aaa2; font-weight: 400; }
.dim-level { font-size: 22rpx; color: #b0845f; background: #faf1e7; padding: 4rpx 16rpx; border-radius: 18rpx; }
.dim-track { height: 10rpx; border-radius: 10rpx; background: #f0e9e0; margin-top: 12rpx; overflow: hidden; }
.dim-fill { height: 100%; border-radius: 10rpx; background: linear-gradient(90deg, #e4b46a, #d98657); }

/* 完整报告入口 */
.entry {
  display: flex; align-items: center;
  background: #fff; border-radius: 32rpx; padding: 28rpx 30rpx;
  margin-top: 24rpx; box-shadow: 0 8rpx 30rpx rgba(90, 70, 50, .06);
}
.entry-main { flex: 1; min-width: 0; }
.entry-t { display: block; font-size: 28rpx; font-weight: 700; color: #3a3531; }
.entry-s { display: block; font-size: 21rpx; color: #a9a19a; margin-top: 8rpx; }
.entry-arrow {
  width: 52rpx; height: 52rpx; border-radius: 50%; background: #f8ede3;
  display: flex; align-items: center; justify-content: center; flex: 0 0 52rpx; margin-left: 20rpx;
}
.entry-arrow-tx { font-size: 32rpx; color: #c26f42; line-height: 1; margin-top: -4rpx; }

/* v1.0 好友互测入口 */
.pair-entry {
  display: flex; align-items: center;
  background: linear-gradient(135deg, #fff8f0, #fdefe0);
  border: 2rpx solid #f0d8bf; border-radius: 32rpx;
  padding: 28rpx 30rpx; margin-top: 24rpx;
}
.pe-main { flex: 1; min-width: 0; }
.pe-t { display: block; font-size: 28rpx; font-weight: 700; color: #8a5a36; }
.pe-s { display: block; font-size: 21rpx; color: #b08e72; margin-top: 8rpx; line-height: 1.5; }
.pe-arrow { font-size: 40rpx; color: #c26f42; margin-left: 16rpx; }

/* ---------- 操作区 ---------- */
.act {
  background: #fff; border-radius: 32rpx; padding: 32rpx 30rpx 26rpx;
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
.act-row { display: flex; margin-top: 18rpx; }
.act-ghost {
  flex: 1; min-width: 0;
  height: 84rpx; line-height: 84rpx; width: auto;
  border-radius: 22rpx; border: 2rpx solid #efe3d5;
  background: #fff; color: #8c8378; font-size: 26rpx; font-weight: 500;
}
.act-ghost::after { border: none; }
.act-ghost + .act-ghost { margin-left: 18rpx; }
.act-note {
  display: block; text-align: center; font-size: 20rpx; color: #b3aaa2;
  margin-top: 22rpx; line-height: 1.6;
}

/* ---------- 风险提示 ---------- */
.risk {
  background: #fbeae7; border-left: 8rpx solid #c15749;
  border-radius: 24rpx; padding: 26rpx 28rpx; margin-top: 24rpx;
}
.risk-t { display: block; font-size: 26rpx; font-weight: 700; color: #a8483c; }
.risk-c { display: block; font-size: 23rpx; color: #8a655e; line-height: 1.7; margin-top: 10rpx; }

.foot {
  display: block; text-align: center; font-size: 21rpx; color: #b3aaa2;
  line-height: 1.7; padding: 30rpx 24rpx 0;
}
</style>
